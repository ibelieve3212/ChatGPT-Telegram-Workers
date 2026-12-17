// Repository root: node --import tsx update_plan/AI_COMPANION_REVIEW/v6/tests/acceptance.ts
// Exercise handleUpdate with real SQLite, sender and provider adapters. HTTP responses are in-process fixtures.
import { setTimeout as sleep } from 'node:timers/promises';
import { SQLiteCache } from '../../../../packages/apps/local/node_modules/cloudflare-worker-adapter/dist/cache/sqlite/index.js';
import { ENV } from '../../../../packages/lib/core/src/config';
import { handleUpdate } from '../../../../packages/lib/core/src/telegram/handler';
import { imageBudgetSnapshot } from '../../../../packages/lib/core/src/telegram/companion/budget';
import { companionStatus } from '../../../../packages/lib/core/src/telegram/companion/scheduler';
import { recentFeed } from '../../../../packages/lib/core/src/telegram/companion/feed';

const db = new SQLiteCache(':memory:');
const token = '42:offline';
const chats = Array.from({ length: 40 }, (_, index) => String(-610 - index));
ENV.merge({ DATABASE: db, TELEGRAM_AVAILABLE_TOKENS: token, TELEGRAM_BOT_NAME: 'mybot', ADMIN_USER_IDS: '10',
    TELEGRAM_API_DOMAIN: 'https://tg.invalid', OPENAI_API_BASE: 'https://model.invalid/v1', OPENAI_API_KEY: 'offline',
    IMAGE_API_BASE: 'https://image.invalid/v1', IMAGE_API_KEY: 'offline', CHAT_GROUP_WHITE_LIST: chats,
    GROUP_CHAT_BOT_ENABLE: true, GROUP_COMPANION_ENABLE: true, GROUP_COMPANION_CHATS: chats, GROUP_COMPANION_ALIASES: '小白',
    GROUP_PROACTIVE_ENABLE: false, GROUP_AUTO_IMAGE_ENABLE: true, IS_POLLING_MODE: true, SAFE_MODE: true,
    GROUP_PROACTIVE_GATE_MODEL: 'v6-gate', GROUP_PROACTIVE_DEBOUNCE_MS: 80, IMAGE_EDIT_ON_REPLY: true, STREAM_MODE: false });
const bot = { id: 42, first_name: 'bot', is_bot: true };
const human = { id: 11, first_name: 'A', is_bot: false };
const admin = { ...human, id: 10 };
const photo = [{ file_id: 'image', file_unique_id: 'unit', width: 1, height: 1 }];
const group = (id: number) => ({ id, type: 'supergroup' as const, title: 'offline', is_forum: true });
const seconds = () => Math.floor(Date.now() / 1000);
let update = 0, sent = 1000, passed = 0, failed = 0;
let calls: string[] = [], texts: string[] = [], prompts: string[] = [], candidates: number[][] = [];
let answer = '文字答复';
const reset = () => { calls = []; texts = []; prompts = []; candidates = []; };
const count = (key: string) => calls.filter(name => name === key).length;
function check(name: string, ok: boolean, data: object) {
    console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(data));
    if (ok) passed++; else failed++;
}
async function post(chat: number, id: number, text: string, extra = {}, started = Date.now()) {
    const message = { chat: group(chat), message_id: id, date: seconds(), from: human, message_thread_id: 7, is_topic_message: true, text, ...extra };
    const response = await handleUpdate(token, { update_id: ++update, message }, started);
    if (response && !response.ok) throw new Error(`Update ${id}: ${response.status} ${await response.text()}`);
}
const parent = (chat: number) => ({ chat: group(chat), message_id: 100, date: seconds(), from: bot, message_thread_id: 7, photo });
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('/file/bot')) return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aB8AAAAASUVORK5CYII=', 'base64'), { headers: { 'Content-Type': 'image/png' } });
    const name = url.split('/').at(-1)!;
    const body = init?.body instanceof FormData ? Object.fromEntries(init.body) : JSON.parse(String(init?.body ?? '{}'));
    const ok = (result: unknown) => Response.json({ ok: true, result });
    if (name === 'completions') {
        let content = answer;
        if (body.model === 'v6-gate') {
            calls.push('gate');
            const match = String(body.messages.at(-1).content).match(/候选ID：(\[[\d,]+\])/);
            if (!match) throw new Error('Gate payload is missing candidate IDs');
            const ids = JSON.parse(match[1]);
            candidates.push(ids);
            content = JSON.stringify({ scene: 'image_request', score: 98, reply_to_msg_id: ids.at(-1), wait_for_human: false, need_image: false, reason: 'fixture' });
        } else calls.push('main');
        return Response.json({ choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }], usage: { total_tokens: 117 } });
    }
    calls.push(name);
    if (name === 'getFile') return ok({ file_path: 'image.png' });
    if (name === 'sendChatAction') return ok(true);
    if (name === 'edits' || name === 'generations') {
        prompts.push(body.prompt);
        return Response.json({ data: [{ url: 'https://image.invalid/mock.png' }] });
    }
    if (name === 'sendMessage' || name === 'sendPhoto') {
        if (body.text) texts.push(body.text);
        return ok({ chat: group(Number(body.chat_id)), from: bot, message_id: ++sent, date: seconds(), text: body.text,
            message_thread_id: Number(body.message_thread_id), photo: name === 'sendPhoto' ? photo : undefined });
    }
    throw new Error(`Unexpected mock endpoint ${name}`);
};

async function intentCases() {
    // An explicit refusal of the operation is never an edit request. Chat, skip and clarify are all safe here.
    const cases = [
        ['别加水印', 'no-edit'], ['把原图发我，别加水印', 'no-edit'], ['把背景保留，别换成蓝色', 'no-edit'],
        ['把照片发我就行，别加滤镜', 'no-edit'], ['把背景换成蓝色要收费吗？', 'no-edit'],
        ['把背景换成蓝色', 'edit'], ['把右下角的水印去掉', 'edit'], ['再加一副黑色墨镜', 'edit'],
        ['去掉右下角的水印', 'edit'], ['换成水彩风', 'edit'], ['改一下', 'clarify'], ['哈哈哈', 'skip'],
    ] as const;
    for (const [index, [text, kind]] of cases.entries()) {
        const chat = -610 - index;
        reset();
        await db.put(`generated-image:42:${chat}:100`, '1');
        await post(chat, 101, text, { reply_to_message: parent(chat) });
        const budget = await imageBudgetSnapshot(`42:${chat}`);
        const none = prompts.length === 0 && count('sendPhoto') === 0 && budget.reservations.length === 0;
        const edited = count('edits') === 1 && !count('generations') && count('sendPhoto') === 1 && budget.day === 1
            && budget.reservations[0]?.status === 'committed' && await db.get(`generated-image:42:${chat}:${sent}`) === '1';
        const valid = kind === 'edit' ? edited : kind === 'clarify' ? none && texts.length === 1 && !count('main')
            : kind === 'skip' ? none && !calls.length : none;
        check(text, valid, { expected: kind, main: count('main'), edits: count('edits'), photos: count('sendPhoto'), quota: budget.day,
            status: budget.reservations[0]?.status, prompt: prompts[0], reply: texts[0] });
    }
}

async function muteCases() {
    ENV.GROUP_PROACTIVE_ENABLE = true;
    ENV.GROUP_PROACTIVE_DRY_RUN = false;
    ENV.GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE = true;
    answer = '<draw>一只小猫</draw>';
    const old = '谁能画一只猫？';
    reset();
    const chat = -630;
    await post(chat, 110, '.闭嘴 5', { from: admin });
    await post(chat, 111, old, { message_thread_id: 8 });
    await post(chat, 112, '.说话', { from: admin });
    await post(chat, 113, old, { message_thread_id: 8 });
    await post(chat, 109, old, { message_thread_id: 8 });
    await sleep(3100);
    const status = await companionStatus(`42:${chat}`);
    const ids = recentFeed(`42:${chat}:8`).filter(entry => !entry.self).map(entry => entry.id);
    check('cross-topic lift accepts only a fresh candidate', !status.muted_until && JSON.stringify(candidates) === '[[113]]' && ids.join() === '109,111,113'
        && status.images_day === 1 && status.sent_last_hour === 1 && count('sendPhoto') === 1, { candidates, ids, quota: status.images_day, speech: status.sent_last_hour });
    // Use the public requestStartedAt parameter to exercise a request which began before timed expiry.
    reset();
    const expired = -631;
    const until = Date.now() - 1000;
    await db.put(`companion:state:42:${expired}`, JSON.stringify({ mutedUntil: until, muteThroughId: 120, sentAt: [], unanswered: 0 }));
    await post(expired, 121, old, { date: Math.floor((until - 500) / 1000) }, until - 500);
    await sleep(300);
    const after = await companionStatus(`42:${expired}`);
    check('request started during mute; now expired', !after.muted_until && !calls.length && !after.gate_calls_day && !after.images_day
        && recentFeed(`42:${expired}:7`).length === 1, { calls, gate: after.gate_calls_day, quota: after.images_day });
    await post(expired, 122, old);
    await sleep(3100);
    const fresh = await companionStatus(`42:${expired}`);
    check('fresh request after timed expiry', JSON.stringify(candidates) === '[[122]]' && fresh.images_day === 1 && fresh.sent_last_hour === 1,
        { candidates, quota: fresh.images_day, speech: fresh.sent_last_hour });
    reset();
    const active = -632;
    await post(active, 1, old);
    for (let i = 0; i < 150 && !count('main'); i++) await sleep(10);
    await post(active, 2, '.闭嘴 5', { from: admin, message_thread_id: 8 });
    const muted = !!(await companionStatus(`42:${active}`)).muted_until;
    await post(active, 3, '.说话', { from: admin, message_thread_id: 8 });
    await sleep(2800);
    const cancelled = await companionStatus(`42:${active}`);
    check('mute in another topic during live turn, then lift', muted && !cancelled.muted_until && count('main') === 1 && !prompts.length
        && !count('sendPhoto') && !cancelled.images_day && !cancelled.sent_last_hour, { muted, calls, quota: cancelled.images_day, speech: cancelled.sent_last_hour });
}
try {
    await intentCases();
    await muteCases();
} finally {
    globalThis.fetch = originalFetch;
    // This version of the local adapter omits its two list statements when closing an isolated SQLite cache.
    for (const handle of ['listStatement', 'listNoLimitStatement']) {
        const statement = Reflect.get(db, handle);
        if (statement) await new Promise<void>((resolve, reject) => statement.finalize((err?: Error) => err ? reject(err) : resolve()));
    }
    await db.close();
}
console.log(`v6: ${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
