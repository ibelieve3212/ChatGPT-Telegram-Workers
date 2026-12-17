import type { WorkerContext } from '#/config';
import type { Message } from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { companionEnabled } from './access';
import { imageBudgetSnapshot, locked } from './budget';
import { sourceAllowed } from './draw-executor';
import { reaction } from './edit-intent';
import { feedKey, recentFeed, visibleEntries } from './feed';
import { gateEvaluate } from './gate';
import { generateReply } from './reply';

interface Candidate { message: Message; context: WorkerContext; order: number }
interface Batch {
    firstAt: number;
    items: Candidate[];
    timer?: ReturnType<typeof setTimeout>;
    running: boolean;
}
interface ChatState {
    mutedUntil: number | 'permanent';
    // Telegram message IDs are ordered across all topics of the same group.
    muteThroughId?: number;
    sentAt: number[];
    unanswered: number;
}
const queues = new Map<string, Batch>();
// Album collection and SAFE_MODE can finish out of order. Telegram IDs, not KV
// completion times, determine whether a candidate predates a passive turn.
const passiveByStore = new WeakMap<typeof ENV.DATABASE, Map<string, { id: number; at: number }>>();

export function messageOrder(message: Message, context: WorkerContext): number {
    if (!message.media_group_id) return message.message_id;
    const topic = feedKey(context.SHARE_CONTEXT.botId, message);
    return (context.albumMessages ?? []).reduce((first, item) =>
        item.media_group_id === message.media_group_id && feedKey(context.SHARE_CONTEXT.botId, item) === topic
            ? Math.min(first, item.message_id) : first, message.message_id);
}

export function superseded(key: string, order: number): boolean {
    const latest = passiveByStore.get(ENV.DATABASE)?.get(key);
    return !!latest && order <= latest.id;
}

export function notePassiveTurn(key: string, id: number) {
    let topics = passiveByStore.get(ENV.DATABASE);
    if (!topics) {
        topics = new Map();
        passiveByStore.set(ENV.DATABASE, topics);
    }
    const now = Date.now();
    const cutoff = now - Math.max(1, ENV.GROUP_PROACTIVE_WINDOW_MINUTES) * 60000;
    for (const [topic, entry] of topics) {
        if (entry.at >= cutoff) break;
        topics.delete(topic);
    }
    if (superseded(key, id)) return;
    topics.delete(key);
    topics.set(key, { id, at: now });
    // A delayed passive update must not cancel newer candidates in the same topic.
    const batch = queues.get(key);
    if (!batch) return;
    batch.items = batch.items.filter(item => item.order > id);
    if (!batch.items.length) cancelProactive(key, 'mentioned');
}

// Pending claims also need explicit cancellation when a group is muted and unmuted.
const pendingClaims = new Map<string, Set<AbortController>>();

export function beginCandidateClaim(key: string) {
    const claims = pendingClaims.get(key) ?? new Set<AbortController>();
    const controller = new AbortController();
    claims.add(controller);
    pendingClaims.set(key, claims);
    return {
        signal: controller.signal,
        finish() {
            claims.delete(controller);
            if (!claims.size && pendingClaims.get(key) === claims) pendingClaims.delete(key);
        },
    };
}
const stateKey = (chat: string) => `companion:state:${chat}`;

// Do not cache a failed KV read as unmuted.
async function stateOf(chat: string): Promise<ChatState> {
    const raw = await ENV.DATABASE.get(stateKey(chat));
    const state: ChatState = raw == null ? { mutedUntil: 0, sentAt: [], unanswered: 0 } : JSON.parse(raw);
    state.sentAt = state.sentAt.filter(at => at > Date.now() - 3600_000);
    return state;
}
async function changeState(chat: string, mutate: (state: ChatState) => void) {
    return locked(stateKey(chat), async () => {
        const state = await stateOf(chat);
        mutate(state);
        // Cooldown updates also rewrite this key. Never attach a TTL while permanently muted.
        const expiry = state.mutedUntil === 'permanent' ? undefined : { expirationTtl: 8 * 86400 };
        await ENV.DATABASE.put(stateKey(chat), JSON.stringify(state), expiry);
        return state;
    });
}
function cooldownLeft(state: ChatState) {
    const last = state.sentAt.at(-1);
    const factor = 2 ** Math.max(0, Math.min(2, state.unanswered - 1));
    return last == null ? 0 : Math.max(0, ENV.GROUP_PROACTIVE_COOLDOWN_SEC * factor - (Date.now() - last) / 1000);
}
function isMuted(state: ChatState, at = Date.now()) {
    return state.mutedUntil === 'permanent' || state.mutedUntil > at;
}
function available(state: ChatState) {
    return !isMuted(state) && !cooldownLeft(state) && state.sentAt.length < ENV.GROUP_PROACTIVE_MAX_PER_HOUR;
}

export function cancelProactive(key: string, reason = 'mentioned') {
    if (reason !== 'mentioned' || !passiveByStore.get(ENV.DATABASE)?.has(key)) {
        const claims = pendingClaims.get(key);
        pendingClaims.delete(key);
        claims?.forEach(controller => controller.abort());
    }
    const batch = queues.get(key);
    if (!batch) return;
    clearTimeout(batch.timer);
    queues.delete(key);
    console.log('[companion]', { cancel_reason: reason });
}

function blockedByMute(state: ChatState, order: number, context: WorkerContext): boolean {
    // A delayed album or SAFE_MODE claim may finish after a manual or timed lift.
    const arrived = context.requestStartedAt ?? Date.now();
    return order <= (state.muteThroughId ?? 0) || isMuted(state, Math.min(arrived, Date.now()));
}

export async function enqueueCandidate(message: Message, context: WorkerContext, signal: AbortSignal) {
    const chat = `${context.SHARE_CONTEXT.botId}:${message.chat.id}`;
    const key = feedKey(context.SHARE_CONTEXT.botId, message);
    const order = messageOrder(message, context);
    const state = await locked(stateKey(chat), () => stateOf(chat));
    if (signal.aborted || superseded(key, order) || blockedByMute(state, order, context)) return;
    const batch = queues.get(key);
    const text = (message.text || message.caption || '').trim();
    if (batch) {
        const answering = batch.items.some(item => item.message.message_id === message.reply_to_message?.message_id);
        if (answering || batch.running) {
            cancelProactive(key, 'human_reply');
            return;
        }
    }
    if (reaction(text) || text.length < 2 || /<\/?draw|`/i.test(text)) return;
    const next: Batch = batch ?? { items: [], firstAt: Date.now(), running: false };
    next.items.push({ message, context, order });
    if (next.items.length > Math.max(1, ENV.GROUP_PROACTIVE_RECENT_LIMIT)) next.items.shift();
    queues.set(key, next);
    clearTimeout(next.timer);
    next.timer = setTimeout(() => {
        next.running = true;
        void evaluate(key, next).catch(() => console.warn('[companion] proactive evaluation failed')).finally(() => {
            if (queues.get(key) === next) queues.delete(key);
        });
    }, Math.max(0, ENV.GROUP_PROACTIVE_DEBOUNCE_MS));
}

async function evaluate(key: string, batch: Batch) {
    const { context, message } = batch.items[0];
    const chat = `${context.SHARE_CONTEXT.botId}:${message.chat.id}`;
    const current = () => queues.get(key) === batch && batch.items.some(item => !superseded(key, item.order))
        && companionEnabled(message) && ENV.IS_POLLING_MODE && ENV.GROUP_PROACTIVE_ENABLE
        && Date.now() - batch.firstAt < ENV.GROUP_PROACTIVE_WINDOW_MINUTES * 60000;
    if (!current()) return;
    const state = await stateOf(chat);
    if (!available(state) || !current()) return;
    batch.items = batch.items.filter(item => !blockedByMute(state, item.order, item.context));
    if (!batch.items.length) return;
    const recent = visibleEntries(recentFeed(key));
    const candidates = batch.items.map(item => item.message.message_id).filter(id => recent.some(entry => entry.id === id));
    if (!candidates.length) return;
    const shadow = ENV.GROUP_PROACTIVE_DRY_RUN;
    const decision = await gateEvaluate(chat, recent, candidates, context);
    const live = () => current() && !shadow && !ENV.GROUP_PROACTIVE_DRY_RUN;
    if (!live() || !decision || decision.scene === 'noise' || decision.score < ENV.GROUP_PROACTIVE_SCORE_THRESHOLD) return;
    if (decision.scene === 'image_request' && !sourceAllowed('unmentioned_request')) return;
    if (decision.scene === 'image_meme' && !sourceAllowed('proactive_meme')) return;
    const selected = batch.items.find(item => item.message.message_id === decision.reply_to_msg_id);
    if (!selected) return;
    // Reused by the image executor and by every Telegram send/retry.
    const isCurrent = () => live() && !superseded(key, selected.order);
    if (decision.scene === 'question_unanswered' || decision.wait_for_human) {
        const wait = batch.firstAt + ENV.GROUP_PROACTIVE_UNANSWERED_DELAY_SEC * 1000 - Date.now();
        if (wait > 0) await new Promise(resolve => setTimeout(resolve, wait));
    }
    // Serialize only live turns across topics. Mute and passive cancellation never wait for generation.
    await locked(`companion:send:${chat}`, async () => {
        const latest = await stateOf(chat);
        if (!available(latest) || blockedByMute(latest, selected.order, selected.context) || !isCurrent()) return;
        const response = await generateReply(selected.message, selected.context, {
            scene: decision.scene, isCurrent, needImage: decision.need_image,
        });
        if (!response?.ok) return;
        const body = await response.clone().json() as { ok: boolean; result?: Message };
        if (!body.ok || !body.result?.message_id) return;
        await changeState(chat, state => {
            state.sentAt.push(Date.now());
            state.unanswered = Math.min(3, state.unanswered + 1);
        });
        console.log('[companion]', { scene: decision.scene, sent_count: 1 });
    });
}

export async function setMuted(chat: string, minutes: number | 'permanent', commandId?: number) {
    const cancelAll = () => {
        for (const key of new Set([...queues.keys(), ...pendingClaims.keys()])) {
            if (key.startsWith(`${chat}:`)) cancelProactive(key, 'mute');
        }
    };
    if (minutes) cancelAll();
    const state = await changeState(chat, state => {
        // Retain the boundary on lift, even if no queue existed at mute time.
        if (commandId !== undefined) {
            if (commandId <= (state.muteThroughId ?? 0)) return;
            state.muteThroughId = commandId;
        }
        state.mutedUntil = minutes === 'permanent' || minutes === 0 ? minutes : Date.now() + minutes * 60_000;
    });
    if (minutes) cancelAll();
    return state.mutedUntil;
}

export async function noteHumanReply(chat: string) {
    await changeState(chat, state => { state.unanswered = 0; });
}

export async function companionStatus(chat: string) {
    const state = await stateOf(chat);
    const gate: { at: number; tokens: number }[] = JSON.parse((await ENV.DATABASE.get(`companion:gate-budget:${chat}`)) ?? '[]');
    const day = gate.filter(call => call.at > Date.now() - 86400_000);
    const images = await imageBudgetSnapshot(chat);
    return { proactive: ENV.GROUP_PROACTIVE_ENABLE, polling: ENV.IS_POLLING_MODE, dry_run: ENV.GROUP_PROACTIVE_DRY_RUN,
        muted_until: isMuted(state) ? state.mutedUntil : null, sent_last_hour: state.sentAt.length,
        cooldown_sec: Math.ceil(cooldownLeft(state)), gate_calls_hour: day.filter(call => call.at > Date.now() - 3600_000).length,
        gate_calls_day: day.length, gate_tokens_day: day.reduce((sum, call) => sum + call.tokens, 0),
        images_hour: images.hour, images_day: images.day };
}
