// From the repository root: node --import tsx update_plan/AI_COMPANION_REVIEW/v3/tests/acceptance.ts
// Exercise the real update chain, OpenAI adapters and SQLite persistence. Stub every HTTP request.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { setTimeout as wait } from 'node:timers/promises';
import { SQLiteCache } from '../../../../packages/apps/local/node_modules/cloudflare-worker-adapter/dist/cache/sqlite/index.js';
import { ENV } from '../../../../packages/lib/core/src/config';
import { handleUpdate } from '../../../../packages/lib/core/src/telegram/handler';
import { companionStatus, setMuted } from '../../../../packages/lib/core/src/telegram/companion/scheduler';
import { imageBudgetSnapshot, reserveImage, settleImage } from '../../../../packages/lib/core/src/telegram/companion/budget';
import { recentFeed } from '../../../../packages/lib/core/src/telegram/companion/feed';

let failures = 0;
function check(name: string, ok: boolean, detail: unknown) {
    console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(detail));
    if (!ok) failures++;
}
const token = '42:offline';
const now = Math.floor(Date.now() / 1000);
const owner = { id: 42, first_name: 'bot', is_bot: true };
const group = (id: number) => ({ id, type: 'supergroup' as const, title: 'offline', is_forum: true });
const file = { file_id: 'img1', file_unique_id: 'u1', width: 100, height: 100 };
const calls: string[] = [];
const sent: string[] = [];
let nextId = 3000;
let failPhoto = false;
let reply = '懂了';
const candidate = 1;
let rateLimited = false;
let onLimit: (() => void) | undefined;
let pausedClaim: (() => Promise<void>) | undefined;
let scene = 'chat';
let gateCount = 0;
let lastChatBody = '';
let updates = 0;
function configure(db: SQLiteCache) {
    const ids = Array.from({ length: 16 }, (_, index) => String(-101 - index));
    const database = {
        get: (key: string) => db.get(key),
        put: async (key: string, value: string, options?: { expirationTtl?: number }) => {
            if (key === 'companion-proactive:42:-116:msg:1') await pausedClaim?.();
            return db.put(key, value, options);
        },
        delete: (key: string) => db.delete(key), listKeys: db.list.bind(db),
    };
    ENV.merge({ DATABASE: database, TELEGRAM_AVAILABLE_TOKENS: token, TELEGRAM_BOT_NAME: 'mybot',
        CHAT_GROUP_WHITE_LIST: ['-100', ...ids], GROUP_COMPANION_ENABLE: true, GROUP_COMPANION_CHATS: ids,
        GROUP_COMPANION_ALIASES: '小白', OPENAI_API_KEY: 'offline', IMAGE_API_KEY: 'offline', IMAGE_API_BASE: 'https://image.invalid/v1',
        OPENAI_API_BASE: 'https://model.invalid/v1', TELEGRAM_API_DOMAIN: 'https://tg.invalid', IS_POLLING_MODE: true,
        GROUP_PROACTIVE_GATE_MODEL: 'test-gate', ADMIN_USER_IDS: '10', STREAM_MODE: false, GROUP_PROACTIVE_DEBOUNCE_MS: 10 });
}
globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.includes('/file/bot')) {
        const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aB8AAAAASUVORK5CYII=', 'base64');
        return new Response(png, { headers: { 'Content-Type': 'image/png' } });
    }
    const body = init?.body instanceof FormData ? Object.fromEntries(init.body) : JSON.parse(String(init?.body || '{}'));
    const endpoint = url.split('/').pop()!;
    calls.push(endpoint);
    const ok = (result: unknown) => Response.json({ ok: true, result });
    if (endpoint === 'getFile') return ok({ file_path: 'offline.png' });
    if (endpoint === 'sendChatAction' || endpoint === 'deleteMessage') return ok(true);
    if (endpoint === 'completions') {
        const isGate = body.model === 'test-gate';
        if (isGate) gateCount++;
        else lastChatBody = JSON.stringify(body.messages);
        const content = isGate ? JSON.stringify({ scene, score: 97, reply_to_msg_id: candidate, wait_for_human: false, need_image: false, reason: 'test' }) : reply;
        return Response.json({ choices: [{ message: { role: 'assistant', content }, finish_reason: 'stop' }], usage: { total_tokens: 123 } });
    }
    if (endpoint === 'edits' || endpoint === 'generations') return Response.json({ data: [{ url: 'https://image.invalid/mock.png' }] });
    if (endpoint === 'sendPhoto' && failPhoto) return Response.json({ ok: false }, { status: 403 });
    if (endpoint === 'sendMessage' && body.chat_id === -114 && body.text === '主动回答' && !rateLimited) {
        rateLimited = true;
        onLimit?.();
        return Response.json({ ok: false, parameters: { retry_after: 1 } }, { status: 429 });
    }
    if (endpoint === 'sendMessage' || endpoint === 'editMessageText' || endpoint === 'sendPhoto') {
        if (body.text) sent.push(body.text);
        return ok({ chat: group(body.chat_id), from: owner, date: now, message_id: body.message_id || ++nextId,
            message_thread_id: body.message_thread_id, text: body.text, photo: endpoint === 'sendPhoto' ? [file] : undefined });
    }
    throw new Error(`Unexpected offline endpoint ${endpoint}`);
};
async function deliver(chatId: number, text: string, extra = {}, id = 1) {
    const message = { message_id: id, date: now, chat: group(chatId), from: { id: 10, is_bot: false, first_name: 'A' }, text,
        message_thread_id: 7, is_topic_message: true, ...extra };
    const response = await handleUpdate(token, { update_id: ++updates, message });
    if (response?.status === 500) throw new Error(await response.text());
}
async function run(path: string) {
    const db = new SQLiteCache(path);
    configure(db);
    if (process.argv[2] === '--restart') {
        const state = await companionStatus('42:-115');
        const again = await reserveImage('42:-115', '11', 'album:x');
        check('SQLite restart', state.images_day === 1 && !!state.muted_until && !again, { images: state.images_day, muted: !!state.muted_until, duplicateReserved: again });
        return;
    }
    await deliver(-100, '@mybot 随便', { entities: [{ type: 'mention', offset: 0, length: 6 }] });
    check('legacy group / production agent mapper', sent.at(-1) === '懂了', sent);
    const cases = [
        ['这张用的什么模型？', 0], ['哈哈哈', 0], ['改一下', 0], ['再加副墨镜', 1],
        ['加了什么滤镜？', 0], ['加了滤镜之后更有感觉了', 0], ['修改后的效果真棒！', 0],
    ] as const;
    for (const [i, [text, expected]] of cases.entries()) {
        const chatId = -101 - i;
        const parent = { chat: group(chatId), from: owner, message_id: 900, message_thread_id: 7, photo: [file], date: now };
        await db.put(`generated-image:42:${chatId}:900`, '1');
        calls.length = 0;
        await deliver(chatId, text, { reply_to_message: parent }, 901);
        const budget = await imageBudgetSnapshot(`42:${chatId}`);
        const edits = calls.filter(call => call === 'edits').length;
        check(text, edits === expected && budget.day === expected && !calls.includes('generations'), {
            expectedEdits: expected, edits, chat: calls.filter(call => call === 'completions').length,
            sentPhotos: calls.filter(call => call === 'sendPhoto').length, quota: budget.day, status: budget.reservations[0]?.status });
    }
    await deliver(-108, 'topic7-only', {}, 100);
    await deliver(-108, '小白，刚才说了什么？', { message_thread_id: 8 }, 101);
    check('topic text isolation', lastChatBody.includes('刚才说了什么') && !lastChatBody.includes('topic7-only'), { leaked: lastChatBody.includes('topic7-only') });
    await deliver(-108, '', { photo: [file] }, 102);
    reply = '<draw refs="102">画只小猫</draw>';
    calls.length = 0;
    await deliver(-108, '小白，画一只猫', { message_thread_id: 8 }, 103);
    check('out-of-topic image', !calls.includes('edits') && !calls.includes('generations'), calls);
    failPhoto = true;
    reply = '<draw>可爱的猫</draw>';
    calls.length = 0;
    await deliver(-109, '小白，画一只猫');
    const billed = (await imageBudgetSnapshot('42:-109')).reservations[0]?.status;
    const written = recentFeed('42:-109:7').some(item => item.self);
    check('failed Telegram photo after upstream success', billed === 'committed' && !written, { billed, written });
    failPhoto = false;
    ENV.GROUP_AUTO_IMAGE_MAX_PER_HOUR = 1;
    calls.length = 0;
    await Promise.all([7, 8].map(thread => deliver(-110, '小白，画一只猫', { message_thread_id: thread, from: { id: thread, is_bot: false, first_name: 'B' } }, thread)));
    const races = calls.filter(method => method === 'generations').length;
    check('concurrent topics / one image slot', races === 1, { upstream: races });
    ENV.GROUP_PROACTIVE_ENABLE = true;
    ENV.GROUP_PROACTIVE_DRY_RUN = true;
    ENV.GROUP_PROACTIVE_GATE_MAX_PER_HOUR = 1;
    ENV.SAFE_MODE = false;
    calls.length = 0;
    for (const id of [1, 1, 2, 3, 4]) await deliver(-111, '有人知道吗？', {}, id);
    await wait(150);
    await deliver(-111, '再问一个问题', {}, 5);
    await wait(150);
    const shadow = await companionStatus('42:-111');
    check('dry run / forced dedup / Gate cap', gateCount === 1 && calls.join() === 'completions' && shadow.gate_tokens_day === 123
        && shadow.images_day === 0 && shadow.sent_last_hour === 0, { gateCount, calls, tokens: shadow.gate_tokens_day, images: shadow.images_day, speech: shadow.sent_last_hour });
    ENV.GROUP_PROACTIVE_DRY_RUN = false;
    ENV.GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE = true;
    ENV.GROUP_AUTO_IMAGE_PROACTIVE_ENABLE = false;
    scene = 'image_request';
    calls.length = 0;
    await deliver(-112, '谁能画只猫？');
    await wait(2900);
    check('unmentioned request enabled', calls.includes('generations') && calls.includes('sendPhoto'), calls);
    scene = 'image_meme';
    calls.length = 0;
    await deliver(-113, '周一又不想上班了');
    await wait(200);
    check('proactive meme disabled', calls.join() === 'completions', [...calls]);
    // Telegram returns 429 on the first send. Admin mutes during the sender's retry delay.
    scene = 'chat';
    reply = '主动回答';
    sent.length = 0;
    const limited = new Promise<void>(resolve => { onLimit = resolve; });
    await deliver(-114, '这个问题有人知道吗？');
    await Promise.race([limited, wait(3500)]);
    if (!rateLimited) throw new Error('No 429 observed');
    await deliver(-114, '.闭嘴 5', {}, 2);
    await wait(1300);
    const muted = await companionStatus('42:-114');
    check('mute during Telegram retry', !!muted.muted_until && !sent.includes('主动回答') && muted.sent_last_hour === 0,
        { muted: !!muted.muted_until, delivered: sent, charged: muted.sent_last_hour });
    // Two long-polling updates can overlap. Pause an earlier candidate's KV claim across a direct mention.
    let release!: () => void;
    const barrier = new Promise<void>(resolve => { release = resolve; });
    const claiming = new Promise<void>(resolve => { pausedClaim = () => { resolve(); return barrier; }; });
    sent.length = 0;
    calls.length = 0;
    const pending = deliver(-116, '谁能画一只猫？');
    await claiming;
    reply = '被动回答';
    await deliver(-116, '@mybot 不用画了', { entities: [{ type: 'mention', offset: 0, length: 6 }] }, 2);
    scene = 'image_request';
    reply = '<draw>可爱的猫</draw>';
    release();
    await pending;
    await wait(2900);
    const stale = await companionStatus('42:-116');
    check('mention during earlier KV claim', sent.includes('被动回答') && !calls.includes('sendPhoto') && !stale.images_day,
        { sent, calls, quota: stale.images_day, proactiveSends: stale.sent_last_hour });
    await setMuted('42:-115', 5);
    if (!await reserveImage('42:-115', '10', 'album:x')) throw new Error('Could not seed persistence test');
    await settleImage('42:-115', 'album:x', 'committed');
}
if (process.argv[2] === '--restart' || process.argv[2] === '--run') {
    await run(process.argv[3]);
} else {
    const root = mkdtempSync(fileURLToPath(new URL('./sqlite-run-', import.meta.url)));
    const path = join(root, 'cache.sqlite');
    try {
        // Each child owns its SQLite connection. Process exit releases the file on Windows.
        for (const mode of ['--run', '--restart']) {
            const child = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(import.meta.url), mode, path], { stdio: 'inherit', timeout: 25000 });
            if (child.status !== 0) failures++;
        }
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
}
if (failures) process.exitCode = 1;
