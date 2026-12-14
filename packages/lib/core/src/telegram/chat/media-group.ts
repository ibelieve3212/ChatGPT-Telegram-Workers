import type * as Telegram from 'telegram-bot-api-types';

// ==== 相册(media group)补齐 ====
// Telegram 客户端里"一条消息带多张图"(相册), 在 Bot API 中是 N 条独立消息(共享 media_group_id):
// - 直接发送相册: bot 收到 N 次 update, 逐条处理会让模型每次只看到一张图、bot 连续回复 N 次;
// - 引用相册中某张图: reply_to_message 只带那一条, Bot API 又无法按 media_group_id 反查同组其它图片。
// 这里用内存缓存把整组图片记下来, 两类场景都补齐为"整组一起给模型"。
// (进程重启后缓存丢失, 引用旧相册会退化为只带被引用的那一张, 与现状一致)

// 缓存 24 小时，最多 200 组；素材和已完成路由分别记录。
export const MEDIA_GROUP_IMAGE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
export const MEDIA_GROUP_IMAGE_CACHE_MAX = 200;

// --- 场景一: 直接发送的相册, 静默期收集整组, 只触发一次回复 ---
interface PendingMediaGroup {
    messages: Telegram.Message[];
    timer: ReturnType<typeof setTimeout> | null;
    deferred: Promise<Telegram.Message[]>;
    resolve: (messages: Telegram.Message[]) => void;
}

// key: media_group_id, value: 尚未收齐的相册
const pendingMediaGroups = new Map<string, PendingMediaGroup>();
const completedMediaGroups = new Map<string, { messages: Telegram.Message[]; expires: number }>();

function scopedGroup(groupId: string, chatId?: number, botId?: number): string {
    return chatId === undefined ? groupId : `${botId ?? ''}:${chatId}:${groupId}`;
}

// 相册的每条消息到达时各调用一次; 静默期(默认 1.5s, 相册各条通常在同一秒内连续到达)内
// 没有新消息即认为整组发送完毕, 把整组消息按 message_id 升序返回给所有等待者(同一个数组)。
export function collectMediaGroup(message: Telegram.Message, quietMs = 1500, scope = ''): Promise<Telegram.Message[]> {
    const groupId = `${scope}:${scopedGroup(message.media_group_id as string, message.chat.id)}`;
    const completed = completedMediaGroups.get(groupId);
    if (completed && completed.expires > Date.now()) {
        // 迟到成员仍补入素材；是否已经实际触发响应由处理链中的持久认领决定。
        if (!completed.messages.some(item => item.message_id === message.message_id)) {
            completed.messages = [...completed.messages, message].sort((a, b) => a.message_id - b.message_id);
        }
        return Promise.resolve(completed.messages);
    }
    if (completed) {
        completedMediaGroups.delete(groupId);
    }
    let entry = pendingMediaGroups.get(groupId);
    if (!entry) {
        // Promise 构造函数体同步执行, resolveRef 赋值先于 await 发生
        let resolveRef!: (messages: Telegram.Message[]) => void;
        const deferred = new Promise<Telegram.Message[]>((resolve) => {
            resolveRef = resolve;
        });
        entry = { messages: [], timer: null, deferred, resolve: resolveRef };
        pendingMediaGroups.set(groupId, entry);
    }
    // 同一条消息重复送达时按 message_id 去重
    if (!entry.messages.some(item => item.message_id === message.message_id)) {
        entry.messages.push(message);
    }
    entry.messages.sort((a, b) => a.message_id - b.message_id);
    if (entry.timer) {
        clearTimeout(entry.timer);
    }
    entry.timer = setTimeout(() => {
        pendingMediaGroups.delete(groupId);
        completedMediaGroups.set(groupId, { messages: entry!.messages, expires: Date.now() + MEDIA_GROUP_IMAGE_CACHE_TTL_MS });
        while (completedMediaGroups.size > MEDIA_GROUP_IMAGE_CACHE_MAX) completedMediaGroups.delete(completedMediaGroups.keys().next().value!);
        entry!.resolve(entry!.messages);
    }, quietMs);
    return entry.deferred;
}

// --- 场景二: 引用相册时按 media_group_id 取回整组图片与整组消息 ---
// file_id 和完整消息放在同一条记录里: 两者必须同时有效、同时淘汰。
// 拆成两个 Map 时容量各自独立计数, 极端情况下会出现「还有图但没有消息」
// 或「有消息但图已丢」的半条记录。
interface MediaGroupEntry {
    fileIds: string[];
    messages: Telegram.Message[];
    expires: number;
}

const mediaGroupCache = new Map<string, MediaGroupEntry>();

// 取或新建一条记录, 顺带处理过期与容量淘汰(统一在写入口做)
function openMediaGroupEntry(key: string): MediaGroupEntry {
    const now = Date.now();
    const existing = mediaGroupCache.get(key);
    if (existing) {
        if (existing.expires >= now) {
            return existing;
        }
        mediaGroupCache.delete(key);
    }
    // 空间不够时: 先清所有已过期条目, 仍不够再按插入顺序淘汰最旧
    if (mediaGroupCache.size >= MEDIA_GROUP_IMAGE_CACHE_MAX) {
        for (const [key, value] of mediaGroupCache) {
            if (value.expires < now) {
                mediaGroupCache.delete(key);
            }
        }
    }
    while (mediaGroupCache.size >= MEDIA_GROUP_IMAGE_CACHE_MAX) {
        const oldest = mediaGroupCache.keys().next();
        if (oldest.done) {
            break;
        }
        mediaGroupCache.delete(oldest.value);
    }
    const entry: MediaGroupEntry = { fileIds: [], messages: [], expires: now + MEDIA_GROUP_IMAGE_CACHE_TTL_MS };
    mediaGroupCache.set(key, entry);
    return entry;
}

// 收到相册消息时记录该组图片的 file_id(自动去重, 组内多条消息逐条补齐)
export function recordMediaGroupImages(groupId: string, fileIds: string[], chatId?: number, botId?: number): void {
    const entry = openMediaGroupEntry(scopedGroup(groupId, chatId, botId));
    for (const id of fileIds) {
        if (!entry.fileIds.includes(id)) {
            entry.fileIds.push(id);
        }
    }
    entry.expires = Date.now() + MEDIA_GROUP_IMAGE_CACHE_TTL_MS;
}

// 记录一条相册消息(用于讨论串补齐: 各条之间没有 reply 关系, 只靠 file_id 补不了 caption)
export function recordMediaGroupMessage(message: Telegram.Message, botId?: number): void {
    if (!message.media_group_id) {
        return;
    }
    const entry = openMediaGroupEntry(scopedGroup(message.media_group_id, message.chat.id, botId));
    if (!entry.messages.some(item => item.message_id === message.message_id)) {
        entry.messages.push(message);
        entry.messages.sort((a, b) => a.message_id - b.message_id);
    }
    entry.expires = Date.now() + MEDIA_GROUP_IMAGE_CACHE_TTL_MS;
}

// 取某相册的整组消息; 未记录过/已过期返回空数组
export function getMediaGroupMessages(groupId: string, chatId?: number, botId?: number): Telegram.Message[] {
    const key = scopedGroup(groupId, chatId, botId);
    const entry = mediaGroupCache.get(key);
    if (!entry) {
        return [];
    }
    if (entry.expires < Date.now()) {
        mediaGroupCache.delete(key);
        return [];
    }
    return entry.messages;
}

// 取某相册的全部图片 file_id; 缓存未命中/已过期返回 null(调用方退化为只带被引用的那一张)
export function getMediaGroupImageFileIds(groupId: string, chatId?: number, botId?: number): string[] | null {
    // 无 chat 的键仅供独立调用；真实入口按 bot+chat 隔离，绝不回退到别的作用域。
    const key = scopedGroup(groupId, chatId, botId);
    const entry = mediaGroupCache.get(key);
    if (!entry) {
        return null;
    }
    if (entry.expires < Date.now()) {
        mediaGroupCache.delete(key);
        return null;
    }
    return entry.fileIds;
}

// 仅供测试: 清空相册相关缓存
export function clearMediaGroupCachesForTest(): void {
    for (const entry of pendingMediaGroups.values()) {
        if (entry.timer)
            clearTimeout(entry.timer);
    }
    pendingMediaGroups.clear();
    completedMediaGroups.clear();
    mediaGroupCache.clear();
}
