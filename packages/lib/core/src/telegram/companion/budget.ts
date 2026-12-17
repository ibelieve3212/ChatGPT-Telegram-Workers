import type { WorkerContext } from '#/config';
import type { Message } from 'telegram-bot-api-types';
import { ENV } from '#/config';

// Single polling instance: serialize KV read-modify-write only, never network/model work.
const locks = new Map<string, Promise<void>>();
export async function locked<T>(key: string, fn: () => Promise<T>): Promise<T> {
    const previous = locks.get(key) ?? Promise.resolve();
    let release!: () => void;
    const current = new Promise<void>(resolve => { release = resolve; });
    locks.set(key, current);
    await previous;
    try { return await fn(); } finally {
        release();
        if (locks.get(key) === current) locks.delete(key);
    }
}

export function triggerKey(message: Message): string {
    return message.media_group_id ? `album:${message.media_group_id}` : `msg:${message.message_id}`;
}

export type ReservationStatus = 'reserved' | 'committed' | 'released' | 'uncertain';
interface ImageReservation {
    key: string;
    status: ReservationStatus;
    userKey: string;
    createdAt: number;
    proactive: boolean;
}
const keyOf = (chat: string) => `companion:image-budget:${chat}`;

async function read(chat: string): Promise<ImageReservation[]> {
    const raw = await ENV.DATABASE.get(keyOf(chat));
    const items: ImageReservation[] = raw == null ? [] : JSON.parse(raw);
    // Fail closed on unavailable or malformed KV. Released requests can be retried.
    return items.filter(item => item.createdAt > Date.now() - 86400_000);
}

async function write(chat: string, items: ImageReservation[]) {
    await ENV.DATABASE.put(keyOf(chat), JSON.stringify(items), { expirationTtl: 2 * 86400 });
}

export async function imageBudgetSnapshot(chat: string) {
    const reservations = await read(chat);
    const active = reservations.filter(item => item.status !== 'released');
    return { hour: active.filter(item => item.createdAt > Date.now() - 3600_000).length, day: active.length, reservations };
}

export async function reserveImage(chat: string, userKey: string, key: string, proactive = false): Promise<boolean> {
    return locked(keyOf(chat), async () => {
        const { hour, day, reservations } = await imageBudgetSnapshot(chat);
        if (!(hour < ENV.GROUP_AUTO_IMAGE_MAX_PER_HOUR && day < ENV.GROUP_AUTO_IMAGE_MAX_PER_DAY)) return false;
        const items = reservations.filter(item => item.status !== 'released');
        const now = Date.now();
        if (items.some(item => item.key === key
            || (item.userKey === userKey && now - item.createdAt < ENV.GROUP_AUTO_IMAGE_USER_COOLDOWN_SEC * 1000)
            || (proactive && item.proactive && now - item.createdAt < ENV.GROUP_AUTO_IMAGE_COOLDOWN_SEC * 1000))) return false;
        items.push({ key, userKey, createdAt: now, status: 'reserved', proactive });
        await write(chat, items);
        return true;
    });
}

export async function settleImage(chat: string, key: string, status: Exclude<ReservationStatus, 'reserved'>) {
    await locked(keyOf(chat), async () => {
        const items = await read(chat);
        const item = items.find(entry => entry.key === key && entry.status === 'reserved');
        if (!item) return;
        item.status = status;
        await write(chat, items);
    });
}

// The provider signals the fetch boundary. Telegram delivery comes AFTER settlement.
export async function withImageBudget(message: Message, context: WorkerContext, proactive: boolean,
    run: (submitted: () => void) => Promise<string | Blob>): Promise<string | Blob> {
    const chat = `${context.SHARE_CONTEXT.botId}:${message.chat.id}`;
    const key = triggerKey(message);
    const user = String(message.from?.id ?? message.sender_chat?.id ?? message.chat.id);
    if (!await reserveImage(chat, user, key, proactive)) throw new Error('群友生图额度不足、冷却中或请求重复');
    let status: Exclude<ReservationStatus, 'reserved'> = 'released';
    try {
        const result = await run(() => { status = 'uncertain'; });
        status = 'committed';
        return result;
    } finally {
        await settleImage(chat, key, status);
    }
}
