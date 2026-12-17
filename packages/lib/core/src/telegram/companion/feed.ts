import type { Message } from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { extractImageFileID } from '../chat';

export interface FeedEntry {
    topic: string;
    id: number;
    date: number;
    author: string;
    text: string;
    replyTo?: number;
    self?: boolean;
    files: string[];
    albumIds: number[];
}

export function feedKey(botId: number, message: Message): string {
    return `${botId}:${message.chat.id}:${message.message_thread_id ?? 0}`;
}

export function projectMessage(botId: number, message: Message, self = false, album: Message[] = []): FeedEntry {
    const author = message.sender_chat?.title || message.from?.first_name || message.from?.username || '群友';
    const items = [message, ...album.filter(item => message.media_group_id && item.media_group_id === message.media_group_id
        && feedKey(0, item) === feedKey(0, message) && !item.from?.is_bot)];
    const images = items.filter(item => extractImageFileID(item));
    return {
        topic: feedKey(botId, message), id: message.message_id, date: message.date,
        author: self ? '我' : author.slice(0, 64),
        text: (message.text || message.caption || '').trim().slice(0, 2200),
        replyTo: message.reply_to_message?.message_id,
        files: [...new Set(images.map(item => item.photo?.at(-1)?.file_id || extractImageFileID(item)!))],
        albumIds: [...new Set(images.map(item => item.message_id))],
        self: self || undefined,
    };
}

// No raw Telegram payloads, file IDs or group text are persisted to the budget store.
const topics = new Map<string, FeedEntry[]>();
export function recentFeed(key: string): FeedEntry[] {
    const cutoff = Date.now() / 1000 - ENV.GROUP_PROACTIVE_WINDOW_MINUTES * 60;
    const entries = (topics.get(key) ?? []).filter(item => item.date >= cutoff);
    if (entries.length) topics.set(key, entries);
    else topics.delete(key);
    return entries.slice();
}

export function recordEntry(key: string, entry: FeedEntry): void {
    if (entry.topic !== key) return;
    const entries = recentFeed(key).filter(item => item.id !== entry.id);
    entries.push(entry);
    entries.sort((a, b) => a.date - b.date || a.id - b.id);
    const limit = Math.max(0, ENV.GROUP_PROACTIVE_RECENT_LIMIT);
    if (entries.length > limit) entries.splice(0, entries.length - limit);
    topics.delete(key);
    if (topics.size >= 512) topics.delete(topics.keys().next().value!);
    topics.set(key, entries);
}

export function publicEntry(item: FeedEntry) {
    const { id, author, text, replyTo, self } = item;
    return { id, author, text, replyTo, self, image: item.files.length ? `[图#${id}]` : undefined };
}

export function visibleEntries(entries: FeedEntry[], budget = 2500): FeedEntry[] {
    let i = entries.length;
    while (i > 0) {
        budget -= JSON.stringify(publicEntry(entries[i - 1])).length + 1;
        if (budget < 0) break;
        i--;
    }
    return entries.slice(i);
}

export function formatFeed(entries: FeedEntry[], budget = 2500): string {
    return visibleEntries(entries, budget).map(item => JSON.stringify(publicEntry(item))).join('\n');
}
