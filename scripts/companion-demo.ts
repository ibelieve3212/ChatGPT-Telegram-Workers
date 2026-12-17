// Run with ./node_modules/.bin/tsx scripts/companion-demo.ts [--status]. No external I/O.
import type { Message } from 'telegram-bot-api-types';
import assert from 'node:assert/strict';
import { setTimeout as wait } from 'node:timers/promises';
import { ENV } from '../packages/lib/core/src/config';
import { imageBudgetSnapshot, reserveImage } from '../packages/lib/core/src/telegram/companion/budget';
import { sourceAllowed } from '../packages/lib/core/src/telegram/companion/draw-executor';
import { companionStatus } from '../packages/lib/core/src/telegram/companion/scheduler';
import { formatFeed, recentFeed } from '../packages/lib/core/src/telegram/companion/feed';
import { handleUpdate } from '../packages/lib/core/src/telegram/handler';

const previewStatus = process.argv.includes('--status');
const token = '42:offline';
const chat = { id: -1001, type: 'supergroup', is_forum: true, title: 'demo' } as const;
const kv = new Map<string, string>();
ENV.merge({
    DATABASE: {
        get: async (key: string) => kv.get(key) ?? null,
        put: async (key: string, value: string) => { kv.set(key, value); },
        delete: async (key: string) => { kv.delete(key); },
    },
    TELEGRAM_AVAILABLE_TOKENS: token, TELEGRAM_BOT_NAME: 'demo_bot',
    CHAT_GROUP_WHITE_LIST: '-1001', GROUP_COMPANION_CHATS: '-1001',
    GROUP_COMPANION_ENABLE: true, GROUP_COMPANION_ALIASES: '小白',
    OPENAI_API_KEY: 'offline', SAFE_MODE: false, ADMIN_USER_IDS: '11',
    IMAGE_API_BASE: 'https://offline.invalid/v1', IMAGE_API_KEY: 'offline', GROUP_AUTO_IMAGE_USER_COOLDOWN_SEC: 0,
    GROUP_PROACTIVE_GATE_MODEL: 'offline-gate', GROUP_PROACTIVE_DEBOUNCE_MS: 15, GROUP_PROACTIVE_GATE_MAX_PER_HOUR: 1,
});
const date = Math.floor(Date.now() / 1000);
let calls = 0;
let sends = 0;
let gates = 0;
let images = 0;
let photo: Message | undefined;
const originalFetch = globalThis.fetch;
globalThis.fetch = async (input, init) => {
    const url = String(input);
    if (url.endsWith('/file/bot42:offline/mock.png')) return new Response(new Blob(['offline image'], { type: 'image/png' }));
    const body = init?.body instanceof FormData ? Object.fromEntries(init.body) : JSON.parse(String(init?.body));
    if (url.endsWith('/sendChatAction')) return Response.json({ ok: true, result: true });
    if (url.endsWith('/getFile')) return Response.json({ ok: true, result: { file_path: 'mock.png' } });
    if (url.endsWith('/images/generations') || url.endsWith('/images/edits')) {
        images++;
        console.log(`mock ${url.split('/').at(-1)}: ${body.prompt}`);
        return Response.json({ data: [{ url: 'https://offline.invalid/result.png' }] });
    }
    if (url.endsWith('/sendPhoto')) {
        photo = { chat, date, message_id: 200 + images, message_thread_id: body.message_thread_id,
            from: { id: 42, is_bot: true, first_name: 'bot' }, photo: [{ file_id: `img-${images}`, file_unique_id: `u${images}`, width: 100, height: 100 }] };
        return Response.json({ ok: true, result: photo });
    }
    if (url.endsWith('/chat/completions') && body.model === 'offline-gate') {
        gates++;
        const content = JSON.stringify({ scene: 'question_unanswered', score: 96, reply_to_msg_id: 20, wait_for_human: true, need_image: false, reason: 'offline' });
        return Response.json({ usage: { total_tokens: 123 }, choices: [{ message: { content }, finish_reason: 'stop' }] });
    }
    if (url.endsWith('/chat/completions')) {
        calls++;
        const content = body.messages.at(-1).content;
        console.log(`mock LLM stream=${body.stream}\n${content}`);
        const reply = content.includes('画一只猫') ? '<draw>一只猫</draw>' : content.includes('周五下午') ? '大家在聊周五下午的聚餐。' : '没看到聚餐时间。';
        return Response.json({ choices: [{ message: { role: 'assistant', content: reply }, finish_reason: 'stop' }] });
    }
    if (url.endsWith('/sendMessage')) {
        sends++;
        console.log(previewStatus ? body.text : `mock Telegram thread=${body.message_thread_id} text=${body.text}`);
        return Response.json({ ok: true, result: { chat, date, message_id: 100 + sends, text: body.text, message_thread_id: body.message_thread_id } });
    }
    throw new Error('Unexpected offline request');
};
async function deliver(id: number, thread: number, text: string, reply_to_message?: Message) {
    const message: Message = {
        chat, date, message_id: id, message_thread_id: thread, is_topic_message: true,
        from: { id: 11, is_bot: false, first_name: '阿明' }, text, reply_to_message,
    };
    const result = await handleUpdate(token, { update_id: id, message });
    if (result && !result.ok) throw new Error(await result.text());
}
async function showStatus() {
    // Seed the offline store, then let the real command compute the rolling usage and render the reply.
    const now = Date.now();
    const minutesAgo = (minutes: number) => now - minutes * 60_000;
    const key = `42:${chat.id}`;
    ENV.IS_POLLING_MODE = ENV.GROUP_PROACTIVE_ENABLE = true;
    ENV.GROUP_PROACTIVE_DRY_RUN = false;
    ENV.GROUP_PROACTIVE_GATE_MODEL = '';
    ENV.GROUP_PROACTIVE_GATE_MAX_PER_HOUR = 20;
    kv.set(`companion:state:${key}`, JSON.stringify({ mutedUntil: 0, unanswered: 1,
        sentAt: [minutesAgo(43), minutesAgo(19), minutesAgo(3) + 15_000] }));
    kv.set(`companion:gate-budget:${key}`, JSON.stringify(Array.from({ length: 86 }, (_, i) => ({
        at: minutesAgo(2 + i * 5), tokens: 400 + i,
    }))));
    kv.set(`companion:image-budget:${key}`, JSON.stringify([12, 90, 165, 300, 450].map(minutes => ({
        createdAt: minutesAgo(minutes), status: 'committed',
    }))));
    await deliver(1, 7, '.群友状态');
    assert.deepEqual([sends, calls, gates, images], [1, 0, 0, 0]);
}
async function demo() {
    await deliver(1, 7, '周五下午聚餐');
    await deliver(1, 7, '周五下午聚餐');
    await deliver(2, 8, '另一个话题');
    await deliver(3, 7, '/unknown');
    console.log(`before alias: calls=${calls} sends=${sends}`);
    await deliver(4, 7, '小白，刚才聊什么？');
    console.log(`after alias: calls=${calls} sends=${sends}`);
    for (const topic of [7, 8]) console.log(`topic ${topic}:\n${formatFeed(recentFeed(`42:-1001:${topic}`))}`);
    assert.equal(calls, 1);
    assert.deepEqual(recentFeed('42:-1001:7').map(item => item.id), [1, 4, 101]);
    await deliver(5, 7, '小白，画一只猫');
    assert.ok(photo);
    await deliver(6, 7, '哈哈哈', photo);
    await deliver(7, 7, '改一下', photo);
    await deliver(8, 7, '再加副墨镜', photo);
    assert.equal(images, 2);
    const { reservations } = await imageBudgetSnapshot('42:-1001');
    console.log('image states:', reservations.map(item => item.status));
    assert.deepEqual(reservations.map(item => item.status), ['committed', 'committed']);
    const race = await Promise.all([reserveImage('42:-1001', '12', 'a'), reserveImage('42:-1001', '13', 'b')]);
    console.log('last slot:', race);
    assert.equal(race.filter(Boolean).length, 1);
    ENV.IS_POLLING_MODE = ENV.GROUP_PROACTIVE_ENABLE = ENV.GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE = true;
    ENV.GROUP_PROACTIVE_DRY_RUN = false;
    console.log('unmentioned/meme:', sourceAllowed('unmentioned_request'), sourceAllowed('proactive_meme'));
    ENV.GROUP_PROACTIVE_DRY_RUN = true;
    const before = [calls, sends, images];
    for (const id of [20, 20, 21, 22, 23]) await deliver(id, 7, `问题片段${id}`);
    await wait(100);
    await deliver(24, 7, '到达 Gate 上限');
    await wait(100);
    const status = await companionStatus('42:-1001');
    assert.deepEqual([calls, sends, images], before);
    assert.equal(gates, 1);
    assert.equal(status.gate_tokens_day, 123);
    console.log(`shadow: gates=${gates} tokens=${status.gate_tokens_day} main=${calls - before[0]} sends=${sends - before[1]} images=${images - before[2]}`);
    await deliver(25, 7, '.闭嘴 5');
    assert.ok((await companionStatus('42:-1001')).muted_until);
    await deliver(26, 7, '.说话');
    assert.equal((await companionStatus('42:-1001')).muted_until, null);
    console.log('offline demo passed');
}
try {
    if (previewStatus) await showStatus();
    else await demo();
} finally {
    globalThis.fetch = originalFetch;
}
