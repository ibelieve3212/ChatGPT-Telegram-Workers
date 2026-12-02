// 相册两种来源的对照实验 + 探测方案的真实调用次数。
// 用法: npx tsx scripts/album-scenarios-probe.ts
//
// 回答两个问题:
//   1. 用户(人)发的多图消息, 引用其中一张时能不能把整组交给模型?
//   2. 只有 bot 发的消息才需要 forward 探测, 那探测到底打多少次 API、花多久?
import type * as Telegram from 'telegram-bot-api-types';
import { extractUserMessage } from '../src/telegram/chat';
import { clearMediaGroupCachesForTest, recordMediaGroupImages } from '../src/telegram/chat/media-group';

// getFile 走真网; 这里只关心"几张图进了请求", 用假 fetch 顶上, 不碰 Telegram。
globalThis.fetch = (async (input: RequestInfo | URL) => {
    const fileId = /file_id=([^&]+)/.exec(String(input))?.[1] ?? 'unknown';
    return new Response(JSON.stringify({ ok: true, result: { file_path: `photos/${fileId}.jpg` } }), {
        headers: { 'content-type': 'application/json' },
    });
}) as typeof fetch;

const BOT_ID = 42;
const CHAT_ID = -1001;

function createContext() {
    return {
        USER_CONFIG: {},
        SHARE_CONTEXT: { botToken: '42:token', botId: BOT_ID, chatId: String(CHAT_ID), chatType: 'group', chatHistoryKey: 'h' },
        requestStartedAt: Date.now(),
    } as never;
}

interface Sender {
    id: number;
    isBot: boolean;
    name: string;
}

const HUMAN: Sender = { id: 7, isBot: false, name: 'Gon' };
const OTHER_BOT: Sender = { id: 999, isBot: true, name: '妙妙小工具Beta' };

function albumSlice(messageId: number, fileId: string, groupId: string, from: Sender, caption?: string): Telegram.Message {
    return {
        message_id: messageId,
        date: 1000 + messageId,
        chat: { id: CHAT_ID, type: 'supergroup', title: 'g' },
        from: { id: from.id, is_bot: from.isBot, first_name: from.name },
        media_group_id: groupId,
        ...(caption ? { caption } : {}),
        photo: [{ file_id: fileId, file_unique_id: `u${messageId}`, width: 800, height: 600 }],
    } as unknown as Telegram.Message;
}

function quote(target: Telegram.Message, text = '小助手 总结一下'): Telegram.Message {
    return {
        message_id: 9000,
        date: 5000,
        chat: { id: CHAT_ID, type: 'supergroup', title: 'g' },
        from: { id: HUMAN.id, is_bot: false, first_name: HUMAN.name },
        text,
        reply_to_message: target,
    } as unknown as Telegram.Message;
}

function summarize(params: any) {
    const content = params.content;
    const images = Array.isArray(content) ? content.filter((part: any) => part.type === 'image') : [];
    const text = typeof content === 'string'
        ? content
        : (Array.isArray(content) ? content.filter((part: any) => part.type === 'text').map((part: any) => part.text).join(' ') : '');
    return { count: images.length, text };
}

// ==== 场景 1/2: 同一段代码, 只改发送者 ====
async function runScenario(name: string, from: Sender, sliceCount: number, quoteIndex: number, record: boolean) {
    clearMediaGroupCachesForTest();
    const groupId = `G_${from.isBot ? 'bot' : 'human'}_${sliceCount}`;
    const slices = Array.from({ length: sliceCount }, (_, i) => albumSlice(100 + i, `${groupId}_${i + 1}`, groupId, from, i === 0 ? '长图切片' : undefined));

    // 模拟入口: bot 能收到 update 时, 每条相册消息各登记一次
    if (record) {
        for (const slice of slices) {
            const fileId = slice.photo![0].file_id;
            recordMediaGroupImages(groupId, [fileId], CHAT_ID, BOT_ID);
        }
    }

    const result = await extractUserMessage(quote(slices[quoteIndex]), createContext());
    const { count, text } = summarize(result.params);
    const hasNotice = text.includes('只收到');
    console.log(`  ${name.padEnd(42)} 切片=${sliceCount} 引用第${quoteIndex + 1}张 -> 进模型 ${count} 张 | 提示=${hasNotice ? '有' : '无'}`);
    return { count, hasNotice };
}

// ==== 场景 3: forward 探测的真实调用次数(算法真跑, API 是本地模拟) ====
interface FakeTelegram {
    store: Map<number, Telegram.Message>;
    forwards: number;
    deletes: number;
    forwardMessage: (chatId: number, fromChatId: number, messageId: number) => Promise<Telegram.Message>;
    deleteMessage: (chatId: number, messageId: number) => Promise<void>;
}

// 相册切片在 Telegram 里是连续 message_id: 5 张切片占 100..104
function createFakeTelegram(slices: Telegram.Message[]): FakeTelegram {
    const store = new Map<number, Telegram.Message>(slices.map(slice => [slice.message_id, slice]));
    const api: FakeTelegram = {
        store,
        forwards: 0,
        deletes: 0,
        async forwardMessage(_chatId, _fromChatId, messageId) {
            api.forwards += 1;
            const source = store.get(messageId);
            if (!source) {
                throw new Error(`message ${messageId} not found`);
            }
            // 转发返回完整 Message(含 photo.file_id 与 media_group_id), 这正是 copyMessage 拿不到的
            return { ...source, message_id: 8000 + messageId } as Telegram.Message;
        },
        async deleteMessage() {
            api.deletes += 1;
        },
    };
    return api;
}

// 探测: 从被引用那条向两边走, 同 media_group_id 就收下, 不同就停。
// 这是准备上线的那套逻辑, 先在这里跑通再谈改代码。
async function probeAlbum(api: FakeTelegram, referenced: Telegram.Message, maxPerSide = 8) {
    const groupId = referenced.media_group_id;
    const fileIds: string[] = [];
    const seen = new Set<number>([referenced.message_id]);
    const collect = (message: Telegram.Message) => {
        if (message.media_group_id !== groupId) {
            return false;
        }
        const fileId = message.photo?.[0]?.file_id;
        if (fileId && !fileIds.includes(fileId)) {
            fileIds.push(fileId);
        }
        return true;
    };
    collect(referenced);

    for (const step of [-1, 1]) {
        for (let i = 1; i <= maxPerSide; i += 1) {
            const id = referenced.message_id + step * i;
            if (seen.has(id)) {
                continue;
            }
            seen.add(id);
            let forwarded: Telegram.Message;
            try {
                forwarded = await api.forwardMessage(CHAT_ID, CHAT_ID, id);
            } catch {
                break;
            } finally {
                await api.deleteMessage(CHAT_ID, 8000 + id);
            }
            if (!collect(forwarded)) {
                break;
            }
        }
    }
    return fileIds.sort();
}

async function runProbeCost(sliceCount: number, quoteIndex: number) {
    const groupId = `COST_${sliceCount}`;
    const slices = Array.from({ length: sliceCount }, (_, i) => albumSlice(100 + i, `${groupId}_${i + 1}`, groupId, OTHER_BOT));
    const api = createFakeTelegram(slices);
    const referenced = slices[quoteIndex];
    const started = Date.now();
    const fileIds = await probeAlbum(api, referenced);
    const elapsed = Date.now() - started;
    const calls = api.forwards + api.deletes;
    console.log(`  切片=${String(sliceCount).padStart(2)} 引用第${quoteIndex + 1}张 -> forward ${api.forwards} 次 + delete ${api.deletes} 次 = ${String(calls).padStart(2)} 次 API | 取回 ${fileIds.length} 个 file_id | 本地耗时 ${elapsed}ms`);
    return { calls, forwards: api.forwards, fileIds: fileIds.length, sliceCount };
}

console.log('==== 场景 1: 人发的相册 (bot 收到过 update) ====');
const human5 = await runScenario('人发 5 张, 引用第 3 张', HUMAN, 5, 2, true);
await runScenario('人发 5 张, 引用第 1 张', HUMAN, 5, 0, true);
await runScenario('人发 5 张, 引用第 5 张', HUMAN, 5, 4, true);

console.log('\n==== 场景 2: bot 发的相册 (Telegram 不投递给 bot) ====');
await runScenario('妙妙发 5 张, 引用第 3 张', OTHER_BOT, 5, 2, false);

console.log('\n==== 场景 3: 探测方案的真实调用次数 (算法真跑, API 本地模拟) ====');
const costs = [];
for (const [slices, quoteAt] of [[3, 1], [5, 2], [5, 0], [5, 4], [10, 4]] as Array<[number, number]>) {
    costs.push(await runProbeCost(slices, quoteAt));
}

const perCallMs = 120; // 假设: 一次 Bot API 往返 ~120ms (Worker 区域近, 属于估计值)
const worst = costs.reduce((max, item) => (item.calls > max.calls ? item : max), costs[0]);
console.log(`\n最坏一档: ${worst.calls} 次 API, 按 ${perCallMs}ms/次估算约 ${(worst.calls * perCallMs / 1000).toFixed(2)}s`);
console.log('群里可见影响: 每次 forward 会短暂出现一张重复图, 该条 delete 紧跟其后');

console.log('\n==== 结论 ====');
console.log(`人发的 5 张相册引用任意一张 -> 进模型 ${human5.count} 张, 提示=${human5.hasNotice ? '有' : '无'} (零额外 API)`);
