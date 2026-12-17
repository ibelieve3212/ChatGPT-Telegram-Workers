// Run from the repository root with node --import tsx update_plan/AI_COMPANION_REVIEW/v4/tests/acceptance.ts
// Use the production update pipeline and SQLite. Replace only the remote HTTP endpoints.
import { setTimeout as wait } from 'node:timers/promises';
import { SQLiteCache } from '../../../../packages/apps/local/node_modules/cloudflare-worker-adapter/dist/cache/sqlite/index.js';
import { ENV } from '../../../../packages/lib/core/src/config';
import { handleUpdate } from '../../../../packages/lib/core/src/telegram/handler';
import { imageBudgetSnapshot } from '../../../../packages/lib/core/src/telegram/companion/budget';
import { recentFeed } from '../../../../packages/lib/core/src/telegram/companion/feed';
import { companionStatus } from '../../../../packages/lib/core/src/telegram/companion/scheduler';

const db = new SQLiteCache(':memory:');
const token = '42:offline';
const chats = Array.from({ length: 50 }, (_, i) => String(-201 - i));
ENV.merge({ DATABASE: db, TELEGRAM_AVAILABLE_TOKENS: token, TELEGRAM_BOT_NAME: 'mybot',
    CHAT_GROUP_WHITE_LIST: chats, GROUP_COMPANION_ENABLE: true, GROUP_COMPANION_CHATS: chats,
    GROUP_COMPANION_ALIASES: '小白', OPENAI_API_KEY: 'offline', IMAGE_API_KEY: 'offline',
    IMAGE_API_BASE: 'https://image.invalid/v1', OPENAI_API_BASE: 'https://model.invalid/v1',
    TELEGRAM_API_DOMAIN: 'https://tg.invalid', IS_POLLING_MODE: true, STREAM_MODE: false,
    GROUP_PROACTIVE_GATE_MODEL: 'test-gate', ADMIN_USER_IDS: '10', GROUP_PROACTIVE_DEBOUNCE_MS: 10 });
const owner = { id: 42, first_name: 'bot', is_bot: true };
const human = { id: 10, first_name: 'A', is_bot: false };
const group = (id: number) => ({ id, type: 'supergroup' as const, title: 'test', is_forum: true });
const file = { file_id: 'img1', file_unique_id: 'unique1', width: 1, height: 1 };
const now = () => Math.floor(Date.now() / 1000);
const calls: string[] = [];
const messages: string[] = [];
const count = (method: string) => calls.filter(name => name === method).length;
const reset = () => { calls.length = messages.length = 0; };
let passed = 0, failed = 0, update = 0, replyId = 9000;
let modelText = '这只是聊天';
let failDownload = false;
let failImage = false;
let retryText = '';
let limited = false;
let scene = 'image_request';
let lastMain = '';
function check(name: string, ok: boolean, stats: unknown) {
    console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(stats));
    if (ok) passed++;
    else failed++;
}
async function deliver(id: number, text: string, messageId: number, extra = {}) {
    const message = { message_id: messageId, date: now(), chat: group(id), from: human,
        text, message_thread_id: 7, is_topic_message: true, ...extra };
    const response = await handleUpdate(token, { update_id: ++update, message });
    if (response?.status === 500) throw new Error(await response.text());
}
const parent = (id: number) => ({ chat: group(id), from: owner, message_id: 100, message_thread_id: 7, photo: [file], date: now() });
globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('/file/bot')) return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aB8AAAAASUVORK5CYII=', 'base64'), { headers: { 'Content-Type': 'image/png' } });
    const method = url.split('/').pop()!;
    const body = init?.body instanceof FormData ? Object.fromEntries(init.body) : JSON.parse(String(init?.body || '{}'));
    const ok = (result: unknown) => Response.json({ ok: true, result });
    calls.push(method);
    if (method === 'getFile') return failDownload ? Response.json({ ok: false }, { status: 400 }) : ok({ file_path: 'pic.png' });
    if (method === 'sendChatAction' || method === 'deleteMessage') return ok(true);
    if (method === 'completions') {
        const gate = body.model === 'test-gate';
        calls.push(gate ? 'gate' : 'main');
        if (!gate) lastMain = JSON.stringify(body.messages);
        const content = gate ? JSON.stringify({ scene, score: 98, reply_to_msg_id: 1,
            wait_for_human: false, need_image: false, reason: 'test' }) : modelText;
        return Response.json({ choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }], usage: { total_tokens: 123 } });
    }
    if (method === 'edits' || method === 'generations') {
        if (failImage) throw new DOMException('offline timeout', 'TimeoutError');
        return Response.json({ data: [{ url: 'https://image.invalid/result.png' }] });
    }
    if (method === 'sendMessage' && retryText && body.text === retryText && !limited) {
        limited = true;
        return Response.json({ ok: false, parameters: { retry_after: 1 } }, { status: 429 });
    }
    if (['sendMessage', 'editMessageText', 'sendPhoto'].includes(method)) {
        if (body.text) messages.push(body.text);
        return ok({ chat: group(Number(body.chat_id)), from: owner, date: now(), message_id: body.message_id || ++replyId,
            message_thread_id: Number(body.message_thread_id), text: body.text, photo: method === 'sendPhoto' ? [file] : undefined });
    }
    throw new Error(`Unexpected mock request ${method}`);
};

// A generated image, one new group per case. The model never proposes a draw here.
for (const [i, [text, expected]] of ([
    ['加上滤镜反而显得很假', 'chat'], ['加上水印要多久', 'chat'], ['加上滤镜会不会失真', 'chat'],
    ['修改这张图花多长时间', 'chat'], ['再加副墨镜', 'edit'], ['换成水彩风', 'edit'],
    ['改一下', 'clarify'], ['哈哈哈', 'skip'], ['这张用的什么模型？', 'chat'],
] as const).entries()) {
    const id = -201 - i;
    await db.put(`generated-image:42:${id}:100`, '1');
    reset();
    await deliver(id, text, 101, { reply_to_message: parent(id) });
    const budget = await imageBudgetSnapshot(`42:${id}`);
    const expectedEdits = Number(expected === 'edit');
    const status = budget.reservations[0]?.status;
    check(text, count('edits') === expectedEdits && count('generations') === 0 && count('sendPhoto') === expectedEdits
        && budget.day === expectedEdits && (!expectedEdits || status === 'committed') && count('main') === Number(expected === 'chat')
        && messages.length === Number(expected === 'chat' || expected === 'clarify'),
    { expected, main: count('main'), edits: count('edits'), photos: count('sendPhoto'), quota: budget.day, status });
}

// Explicit commands keep priority, and duplicate notifications produce a single feed item.
reset();
ENV.SAFE_MODE = false;
for (const [i, text] of ['/img@other 一只猫', '/unknown', '.群友状态'].entries()) await deliver(-210, text, i + 1);
await deliver(-210, '周五打球', 100);
await deliver(-210, '周五打球', 100);
await deliver(-210, '其他机器人的话', 101, { from: { ...owner, id: 52 } });
await deliver(-210, '小白：刚才说什么', 102);
const feed = recentFeed('42:-210:7');
check('passive feed, commands and duplicate notifications', feed.length === 3 && feed[0].text === '周五打球'
    && feed[1].text === '刚才说什么' && !!feed[2].self && count('main') === 1 && count('gate') === 0
    && !count('generations') && lastMain.includes('周五打球') && !lastMain.includes('其他机器人的话'), feed.map(item => item.text));
for (const [i, text] of ['/img 小猫', '.生图 小狗'].entries()) {
    reset();
    ENV.GROUP_IMAGE_BUDGET_INCLUDE_COMMANDS = !!i;
    const id = -211 - i;
    await deliver(id, text, 1);
    const budget = await imageBudgetSnapshot(`42:${id}`);
    check(text, count('generations') === 1 && count('sendPhoto') === 1 && !count('main') && !recentFeed(`42:${id}:7`).length && budget.day === i,
        { generations: count('generations'), photos: count('sendPhoto'), quota: budget.day, pooled: !!i });
}
ENV.GROUP_IMAGE_BUDGET_INCLUDE_COMMANDS = false;
reset();
await db.put('generated-image:42:-213:100', '1');
failDownload = true;
await deliver(-213, '再加副墨镜', 101, { reply_to_message: parent(-213) });
failDownload = false;
const released = await imageBudgetSnapshot('42:-213');
check('failed download', released.reservations[0]?.status === 'released' && !released.day && !count('edits') && !count('generations'),
    { status: released.reservations[0]?.status, quota: released.day, calls });
reset();
modelText = '<draw>一只小猫</draw>';
failImage = true;
await deliver(-214, '小白，画只猫', 1);
await deliver(-214, '小白，画只猫', 1);
failImage = false;
const uncertain = await imageBudgetSnapshot('42:-214');
check('timeout and redelivery', uncertain.reservations[0]?.status === 'uncertain' && uncertain.day === 1 && count('generations') === 1 && !count('sendPhoto'),
    { status: uncertain.reservations[0]?.status, quota: uncertain.day, calls });
reset();
ENV.GROUP_PROACTIVE_ENABLE = true;
ENV.GROUP_PROACTIVE_DRY_RUN = false;
ENV.GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE = true;
ENV.IS_POLLING_MODE = false;
await deliver(-215, '谁能画一只猫？', 1);
await wait(150);
check('non-polling feed only', !calls.length && recentFeed('42:-215:7').length === 1, { calls });
ENV.IS_POLLING_MODE = true;
ENV.SAFE_MODE = true;
const mention = { entities: [{ type: 'mention', offset: 0, length: 6 }] };

// Natural ordering: Telegram albums are collected for 1.5s before OldMessageFilter runs.
// Start two updates concurrently as in long polling. No pauses inside KV or the scheduler.
reset();
const album = [1, 2].map(n => deliver(-216, '', n, { text: undefined, media_group_id: '23001',
    photo: [{ ...file, file_id: `album${n}`, file_unique_id: `u${n}` }], caption: n === 1 ? '谁能画一只猫？' : undefined }));
await wait(100);
modelText = '好的，不画了';
await deliver(-216, '@mybot 不用画了', 3, mention);
const beforeCollection = recentFeed('42:-216:7').map(entry => entry.id);
modelText = '<draw>一只小猫</draw>';
await Promise.all(album);
await wait(3000);
const stale = await companionStatus('42:-216');
check('mention while collecting album', messages.includes('好的，不画了') && !count('sendPhoto') && !count('generations') && !count('edits')
    && !stale.images_day && !stale.sent_last_hour, { beforeCollection, messages, calls, quota: stale.images_day, speech: stale.sent_last_hour });

// Pause an older message at the ordinary SAFE_MODE claim, just before CompanionRouter.
reset();
const store = ENV.DATABASE;
const put = store.put.bind(store);
let resume!: () => void;
const hold = new Promise<void>(resolve => { resume = resolve; });
let blocked = false;
store.put = async (key, value, options) => {
    if (key.startsWith('processed:') && key.endsWith('/1')) {
        blocked = true;
        await hold;
    }
    return put(key, value, options);
};
const earlier = deliver(-217, '谁能画只猫？', 1);
for (let n = 0; n < 100 && !blocked; n++) await wait(10);
try {
    modelText = '好的，不画了';
    await deliver(-217, '@mybot 不用画了', 2, mention);
} finally {
    store.put = put;
    modelText = '<draw>一只小猫</draw>';
    resume();
}
await earlier;
await wait(3000);
const late = await companionStatus('42:-217');
check('mention during SAFE_MODE claim', blocked && messages.includes('好的，不画了') && !count('sendPhoto') && !count('generations')
    && !late.images_day && !late.sent_last_hour, { blocked, messages, calls, quota: late.images_day, speech: late.sent_last_hour });

// Same 429 path as v3, this time cancelled by a passive mention in the same topic.
reset();
scene = 'chat';
modelText = retryText = '旧主动回答';
await deliver(-218, '今天过得真快啊', 1);
for (let n = 0; n < 400 && !limited; n++) await wait(10);
modelText = '新被动回答';
await deliver(-218, '@mybot 今天星期几', 2, mention);
await wait(1300);
const cancelled = await companionStatus('42:-218');
check('mention during 429 retry', limited && messages.join() === '新被动回答' && count('sendMessage') === 2 && cancelled.sent_last_hour === 0,
    { limited, messages, attempts: count('sendMessage'), speech: cancelled.sent_last_hour });
console.log(`v4: ${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
