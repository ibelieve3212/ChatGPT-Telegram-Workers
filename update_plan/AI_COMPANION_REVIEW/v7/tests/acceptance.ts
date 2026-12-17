// From repository root: node --import tsx update_plan/AI_COMPANION_REVIEW/v7/tests/acceptance.ts
// No live network. Exercise handleUpdate, the provider adapters, Telegram sender and budget storage.
import { ENV } from '../../../../packages/lib/core/src/config';
import { handleUpdate } from '../../../../packages/lib/core/src/telegram/handler';
import { imageBudgetSnapshot } from '../../../../packages/lib/core/src/telegram/companion/budget';
import { recentFeed } from '../../../../packages/lib/core/src/telegram/companion/feed';

const cases = [
    { text: '把这张图留着，别加水印。', intent: 'chat' },
    { text: '把背景保留别换成蓝色', intent: 'chat' },
    { text: '麻烦把原图发给我,别加滤镜!', intent: 'chat' },
    { text: '把原图发给我\n别加水印', intent: 'chat' },
    { text: '把照片留着；请勿去掉水印', intent: 'chat', caption: true },
    { text: '把水印先别去掉', intent: 'chat' },
    { text: '别把背景换成蓝色', intent: 'chat' },
    { text: '把右下角的水印去掉要多长时间', intent: 'chat' },
    { text: '把水印去掉会不会影响画质？', intent: 'chat' },
    { text: '请帮我把左上角的水印去掉吧！', intent: 'edit' },
    { text: '把墨镜戴上', intent: 'edit' },
    { text: '把背景换成浅蓝色', intent: 'edit' },
    { text: '把图中的路人移除', intent: 'edit', caption: true },
    { text: '把背景换成', intent: 'clarify' },
    { text: '😂', intent: 'skip' },
    { text: '别把水印去掉', intent: 'no-draw', proposal: true },
    { text: '把水印去掉', intent: 'no-draw', disableReplyEdit: true },
    { text: '把水印去掉', intent: 'no-draw', disableImage: true },
    { text: '把水印去掉', intent: 'edit', duplicates: true },
    { text: '再加副墨镜', intent: 'edit', duplicates: true, safeOff: true },
] as const;
const token = '42:offline';
const chats = cases.map((_, index) => String(-710 - index));
const records = new Map<string, string>();
const database = {
    async get(key: string) { return records.get(key) ?? null; },
    async put(key: string, value: string) { records.set(key, value); },
    async delete(key: string) { records.delete(key); },
    async listKeys(prefix: string) { return [...records.keys()].filter(k => k.startsWith(prefix)); },
};
ENV.merge({ DATABASE: database, TELEGRAM_AVAILABLE_TOKENS: token, TELEGRAM_BOT_NAME: 'mybot', CHAT_GROUP_WHITE_LIST: chats,
    GROUP_CHAT_BOT_ENABLE: true, GROUP_COMPANION_ENABLE: true, GROUP_COMPANION_CHATS: chats, IS_POLLING_MODE: true,
    GROUP_PROACTIVE_ENABLE: false, STREAM_MODE: false, OPENAI_API_BASE: 'https://chat.invalid/v1', OPENAI_API_KEY: 'offline',
    IMAGE_API_BASE: 'https://image.invalid/v1', IMAGE_API_KEY: 'offline', TELEGRAM_API_DOMAIN: 'https://tg.invalid' });
const bot = { id: 42, first_name: 'mybot', is_bot: true };
const user = { id: 11, first_name: 'A', is_bot: false };
const photo = (id: string) => [{ file_id: id, file_unique_id: `unique-${id}`, width: 1, height: 1 }];
const now = () => Math.floor(Date.now() / 1000);
let sequence = 0, replyId = 1000, failures = 0;
const original = globalThis.fetch;
try {
    for (const [index, item] of cases.entries()) {
        const chat = { id: Number(chats[index]), title: 'offline', type: 'supergroup' as const, is_forum: true };
        const key = `42:${chat.id}`;
        ENV.SAFE_MODE = !('safeOff' in item);
        ENV.GROUP_AUTO_IMAGE_ENABLE = !('disableImage' in item);
        ENV.IMAGE_EDIT_ON_REPLY = !('disableReplyEdit' in item);
        const calls: string[] = [], texts: string[] = [], images: number[] = [];
        const unexpected: string[] = [];
        const count = (method: string) => calls.filter(m => m === method).length;
        globalThis.fetch = async (input, init) => {
            const url = String(input);
            if (url.includes('/file/bot')) return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aB8AAAAASUVORK5CYII=', 'base64'), { headers: { 'Content-Type': 'image/png' } });
            const method = url.split('/').at(-1)!;
            calls.push(method);
            const body = init?.body instanceof FormData ? Object.fromEntries(init.body) : JSON.parse(String(init?.body ?? '{}'));
            const ok = (result: unknown) => Response.json({ ok: true, result });
            if (method === 'getFile') return ok({ file_path: `${body.file_id}.png` });
            if (method === 'sendChatAction') return ok(true);
            if (method === 'completions') {
                const content = 'proposal' in item ? '<draw refs="100">加上水印</draw>' : '正常聊天';
                return Response.json({ choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }], usage: { total_tokens: 99 } });
            }
            if (method === 'edits' || method === 'generations') {
                if (init?.body instanceof FormData) images.push(init.body.getAll('image').length + init.body.getAll('image[]').length);
                return Response.json({ data: [{ url: 'https://image.invalid/test.png' }] });
            }
            if (method === 'sendMessage' || method === 'sendPhoto') {
                if (body.text) texts.push(body.text);
                return ok({ chat, from: bot, message_id: ++replyId, message_thread_id: Number(body.message_thread_id), date: now(),
                    text: body.text, photo: method === 'sendPhoto' ? photo('result') : undefined });
            }
            unexpected.push(method);
            throw new Error(`Unexpected offline endpoint ${method}`);
        };
        await database.put(`generated-image:${key}:100`, '1');
        async function deliver() {
            const message = { chat, from: user, message_id: 101, date: now(), message_thread_id: 7, is_topic_message: true,
                ...('caption' in item ? { caption: item.text, photo: photo('second') } : { text: item.text }),
                reply_to_message: { chat, from: bot, date: now(), message_id: 100, message_thread_id: 7, photo: photo('base') } };
            const response = await handleUpdate(token, { update_id: ++sequence, message });
            if (response && !response.ok) throw new Error(`Update ${sequence}: ${response.status} ${await response.text()}`);
        }
        await Promise.all('duplicates' in item ? [deliver(), deliver()] : [deliver()]);
        const budget = await imageBudgetSnapshot(key);
        const feed = recentFeed(`${key}:7`);
        const none = !count('edits') && !count('generations') && !count('sendPhoto') && !budget.reservations.length;
        const edited = count('edits') === 1 && !count('generations') && count('sendPhoto') === 1 && count('completions') === 0
            && images[0] === ('caption' in item ? 2 : 1) && budget.day === 1 && budget.reservations[0]?.status === 'committed'
            && await database.get(`generated-image:${key}:${replyId}`) === '1' && feed.filter(entry => entry.self && entry.files.length).length === 1;
        const ok = !unexpected.length && feed.filter(entry => entry.id === 101).length === 1 && (item.intent === 'edit' ? edited
            : item.intent === 'chat' ? none && count('completions') === 1 && texts.join() === '正常聊天'
            : item.intent === 'clarify' ? none && count('completions') === 0 && texts.length === 1 && texts[0].includes('怎么改')
            : item.intent === 'skip' ? none && !calls.length : none);
        console.log(ok ? 'PASS' : 'FAIL', index + 1, item.text, JSON.stringify({ intent: item.intent, main: count('completions'),
            edits: count('edits'), photos: count('sendPhoto'), quota: budget.day, inputs: images[0], ...(!ok ? { calls, texts, unexpected } : {}) }));
        if (!ok) failures++;
    }
} finally {
    globalThis.fetch = original;
}
console.log(`v7: ${cases.length - failures} passed, ${failures} failed`);
if (failures) process.exitCode = 1;
