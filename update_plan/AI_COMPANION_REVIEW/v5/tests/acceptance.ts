// From repository root: node --import tsx update_plan/AI_COMPANION_REVIEW/v5/tests/acceptance.ts
// Real update handlers, OpenAI adapters, Telegram sender and SQLite. No HTTP traffic leaves this process.
import { setTimeout as wait } from 'node:timers/promises';
import { SQLiteCache } from '../../../../packages/apps/local/node_modules/cloudflare-worker-adapter/dist/cache/sqlite/index.js';
import { ENV } from '../../../../packages/lib/core/src/config';
import { handleUpdate } from '../../../../packages/lib/core/src/telegram/handler';
import { imageBudgetSnapshot } from '../../../../packages/lib/core/src/telegram/companion/budget';
import { recentFeed } from '../../../../packages/lib/core/src/telegram/companion/feed';
import { companionStatus } from '../../../../packages/lib/core/src/telegram/companion/scheduler';

const db = new SQLiteCache(':memory:');
const token = '42:offline';
const bot = { id: 42, is_bot: true, first_name: 'mybot' };
const admin = { id: 10, is_bot: false, first_name: 'Admin' };
const user = { id: 11, is_bot: false, first_name: 'A' };
const photo = [{ file_id: 'base-photo', file_unique_id: 'base', width: 1, height: 1 }];
const chats = Array.from({ length: 50 }, (_, n) => String(-501 - n));
const group = (id: number) => ({ id, type: 'supergroup' as const, title: 'Offline', is_forum: true });
const now = () => Math.floor(Date.now() / 1000);
ENV.merge({ DATABASE: db, TELEGRAM_AVAILABLE_TOKENS: token, TELEGRAM_BOT_NAME: 'mybot', ADMIN_USER_IDS: '10',
    TELEGRAM_API_DOMAIN: 'https://tg.invalid', OPENAI_API_BASE: 'https://model.invalid/v1', OPENAI_API_KEY: 'offline',
    IMAGE_API_BASE: 'https://image.invalid/v1', IMAGE_API_KEY: 'offline', CHAT_GROUP_WHITE_LIST: chats,
    GROUP_CHAT_BOT_ENABLE: true, GROUP_COMPANION_ENABLE: true, GROUP_COMPANION_CHATS: chats, GROUP_COMPANION_ALIASES: '小白',
    GROUP_PROACTIVE_GATE_MODEL: 'gate-offline', GROUP_PROACTIVE_ENABLE: false, GROUP_AUTO_IMAGE_ENABLE: true,
    IS_POLLING_MODE: true, SAFE_MODE: true, IMAGE_EDIT_ON_REPLY: true, STREAM_MODE: false });

let update = 0, messageId = 5000, passed = 0, failed = 0;
let chatId = -500;
let calls: string[] = [], delivered: string[] = [], gateIds: number[][] = [], photoTopics: number[] = [];
let generatedText = '只作文字回复';
let pauseEndpoint: ((name: string) => Promise<void>) | undefined;
const key = () => `42:${chatId}`;
function newGroup() {
    chatId--;
    calls = [];
    delivered = [];
    gateIds = [];
    photoTopics = [];
    pauseEndpoint = undefined;
}
function check(label: string, ok: boolean, detail: object) {
    console.log(ok ? 'PASS' : 'FAIL', label, JSON.stringify(detail));
    if (ok) passed++;
    else failed++;
}
async function post(id: number, text: string, extra = {}) {
    const message = { chat: group(chatId), from: user, date: now(), message_id: id, message_thread_id: 7, is_topic_message: true, text, ...extra };
    const response = await handleUpdate(token, { update_id: ++update, message });
    if (response && !response.ok) throw new Error(`Unexpected update failure ${response.status} ${await response.text()}`);
}
const parent = (id: number) => ({ chat: group(chatId), from: bot, date: now(), message_id: id, message_thread_id: 7, photo });
const count = (method: string) => calls.filter(name => name === method).length;
const oldFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('/file/bot')) return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aB8AAAAASUVORK5CYII=', 'base64'), { headers: { 'Content-Type': 'image/png' } });
    const method = url.split('/').at(-1)!;
    const body = init?.body instanceof FormData ? Object.fromEntries(init.body) : JSON.parse(String(init?.body || '{}'));
    const ok = (result: unknown) => Response.json({ ok: true, result });
    if (method === 'completions') {
        const gate = body.model === 'gate-offline';
        calls.push(gate ? 'gate' : 'main');
        let content = generatedText;
        if (gate) {
            const match = String(body.messages.at(-1).content).match(/候选ID：(\[[\d,]+\])/);
            if (!match) throw new Error('Missing Gate candidates');
            const ids = JSON.parse(match[1]) as number[];
            gateIds.push(ids);
            content = JSON.stringify({ scene: 'image_request', score: 98, reply_to_msg_id: ids.at(-1),
                wait_for_human: false, need_image: false, reason: 'offline' });
        }
        return Response.json({ choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }], usage: { total_tokens: 117 } });
    }
    calls.push(method);
    await pauseEndpoint?.(method);
    if (method === 'getFile') return ok({ file_path: 'test.png' });
    if (method === 'sendChatAction') return ok(true);
    if (method === 'edits' || method === 'generations') return Response.json({ data: [{ url: 'https://image.invalid/test.png' }] });
    if (method === 'sendMessage' || method === 'sendPhoto') {
        if (body.text) delivered.push(body.text);
        if (method === 'sendPhoto') photoTopics.push(Number(body.message_thread_id));
        return ok({ from: bot, chat: group(Number(body.chat_id)), date: now(), message_id: ++messageId,
            message_thread_id: Number(body.message_thread_id), text: body.text, photo: method === 'sendPhoto' ? photo : undefined });
    }
    throw new Error(`Unexpected mock endpoint ${method}`);
};

async function inspect() {
    const state = await companionStatus(key());
    const budget = await imageBudgetSnapshot(key());
    return { gateIds, calls, photoTopics, delivered, quota: budget.day, status: budget.reservations[0]?.status, speech: state.sent_last_hour };
}
async function waitUntil(condition: () => boolean, timeout: number) {
    const start = Date.now();
    while (!condition() && Date.now() - start < timeout) await wait(20);
    return condition();
}

async function imageReplies() {
    // Each case gets a fresh group, a registered image and an ordinary text-only answer from the chat model.
    const cases = [
        ['换成黑白不如原图自然', 'chat'], ['去掉背景没必要', 'chat'], ['加个水印有啥用', 'chat'],
        ['去掉水印收费不', 'chat'], ['换成水彩风好看吗？', 'chat'], ['修改这张图要花多少钱', 'chat'],
        ['改一下', 'clarify'], ['😂', 'skip'], ['再加副墨镜', 'edit'], ['把背景换成蓝色', 'edit'], ['去掉右下角的水印', 'edit'],
    ] as const;
    for (const [text, expected] of cases) {
        newGroup();
        await db.put(`generated-image:${key()}:100`, '1');
        await post(101, text, { reply_to_message: parent(100) });
        const b = await imageBudgetSnapshot(key());
        const edits = Number(expected === 'edit');
        const registered = await db.get(`generated-image:${key()}:${messageId}`) === '1';
        const ok = count('edits') === edits && !count('generations') && count('sendPhoto') === edits && b.day === edits
            && b.reservations.length === edits && (!edits || (registered && b.reservations[0].status === 'committed'))
            && count('main') === Number(expected === 'chat') && delivered.length === Number(['chat', 'clarify'].includes(expected))
            && (expected !== 'clarify' || delivered[0].includes('怎么改'));
        check(text, ok, { expected, main: count('main'), edits: count('edits'), photos: count('sendPhoto'), quota: b.day, status: b.reservations[0]?.status });
    }
    newGroup();
    generatedText = '<draw>窗边的小猫</draw>';
    await post(1, '小白，画一只小猫');
    const first = messageId;
    // A second user edits the delivered result to avoid the configured per-user cooldown.
    await post(++messageId, '再加副墨镜', { from: admin, reply_to_message: parent(first) });
    const b = await imageBudgetSnapshot(key());
    const own = recentFeed(`${key()}:7`).filter(item => item.self && item.files.length > 0);
    const registered = await Promise.all(own.map(item => db.get(`generated-image:${key()}:${item.id}`)));
    check('generate then edit delivered image', count('generations') === 1 && count('edits') === 1 && count('sendPhoto') === 2
        && b.day === 2 && own.length === 2 && registered.every(value => value === '1'), { calls, quota: b.day, registered });
}

async function ordering() {
    ENV.GROUP_PROACTIVE_ENABLE = true;
    ENV.GROUP_PROACTIVE_DRY_RUN = false;
    ENV.GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE = true;
    ENV.GROUP_PROACTIVE_DEBOUNCE_MS = 100;
    const draw = '<draw>窗边的小猫</draw>';
    const passive = '好的，已取消';
    // A delayed passive turn must cancel #10 but leave #12 in the same batch.
    newGroup();
    await post(10, '谁能画只猫？');
    await post(12, '谁能画只小狗？');
    generatedText = passive;
    await post(11, '小白，不用画猫了');
    generatedText = draw;
    await waitUntil(() => photoTopics.length > 0, 3600);
    await wait(100);
    const mixed = await inspect();
    check('late alias between two candidates', JSON.stringify(gateIds) === '[[12]]' && delivered[0] === passive
        && count('generations') === 1 && mixed.quota === 1 && mixed.speech === 1 && photoTopics.join() === '7', mixed);
    // A stale candidate in topic 7 must not suppress another topic in the same group.
    newGroup();
    generatedText = passive;
    await post(15, '小白，不用画了');
    generatedText = draw;
    await post(13, '谁能画只猫？');
    await post(14, '谁能画只小狗？', { message_thread_id: 8 });
    await waitUntil(() => photoTopics.length > 0, 3600);
    await wait(100);
    const other = await inspect();
    check('different topic stays live', JSON.stringify(gateIds) === '[[14]]' && photoTopics.join() === '8' && other.quota === 1 && other.speech === 1, other);
    // Cancel live tasks on opposite sides of the upstream submission boundary.
    for (const endpoint of ['sendChatAction', 'generations']) {
        newGroup();
        let resume!: () => void;
        const barrier = new Promise<void>(resolve => { resume = resolve; });
        pauseEndpoint = async name => { if (name === endpoint) await barrier; };
        generatedText = draw;
        await post(1, '谁能画只猫？');
        const reached = await waitUntil(() => calls.includes(endpoint), 3800);
        try {
            generatedText = passive;
            await post(2, '小白，不用画了');
        } finally { resume(); }
        await wait(400);
        const result = await inspect();
        const submitted = Number(endpoint === 'generations');
        check(`alias during ${endpoint}`, reached && delivered[0] === passive && !count('sendPhoto') && count('generations') === submitted
            && result.status === (submitted ? 'committed' : 'released') && result.quota === submitted && result.speech === 0, result);
    }
    // Mute and lift while two album fragments are still being collected, before the candidate claim exists.
    newGroup();
    generatedText = draw;
    const album = [1, 2].map(id => post(id, '', { text: undefined, media_group_id: '50001',
        photo: [{ ...photo[0], file_id: `photo${id}`, file_unique_id: `u${id}` }], caption: id === 1 ? '谁能画只猫？' : undefined }));
    await wait(100);
    await post(3, '.闭嘴 5', { from: admin });
    const muted = !!(await companionStatus(key())).muted_until;
    await post(4, '.说话', { from: admin });
    const lifted = !(await companionStatus(key())).muted_until;
    const prior = recentFeed(`${key()}:7`).length;
    await Promise.all(album);
    await wait(3200);
    const stale = await inspect();
    check('mute and lift during album collection', muted && lifted && prior === 0 && delivered.length === 2 && !count('generations')
        && !count('sendPhoto') && stale.quota === 0 && stale.speech === 0, { muted, lifted, prior, ...stale });
    // A request during mute should not become eligible when the admin lifts mute before debounce ends.
    newGroup();
    ENV.GROUP_PROACTIVE_DEBOUNCE_MS = 5000;
    await post(1, '.闭嘴 5', { from: admin });
    await post(2, '谁能画只猫？');
    const wasMuted = !!(await companionStatus(key())).muted_until;
    await post(3, '.说话', { from: admin });
    await wait(8100);
    const deferred = await inspect();
    check('request during mute, lift before debounce', wasMuted && delivered.length === 2 && !count('generations')
        && !count('sendPhoto') && deferred.quota === 0 && deferred.speech === 0, { wasMuted, ...deferred });
}
try {
    await imageReplies();
    await ordering();
} finally {
    globalThis.fetch = oldFetch;
    // This adapter version closes get/put/delete but leaves both list statements open.
    // Finalize only the two remaining handles belonging to this isolated test DB.
    for (const name of ['listStatement', 'listNoLimitStatement']) {
        const stmt = Reflect.get(db, name);
        if (stmt) await new Promise<void>((resolve, reject) => stmt.finalize((err?: Error) => err ? reject(err) : resolve()));
    }
    await db.close();
    console.log('SQLite closed');
}
console.log(`v5: ${passed} passed, ${failed} failed`);
if (failed) process.exitCode = 1;
