// Local release check: node --import tsx update_plan/check-companion-command-roles.ts
// Run through handleUpdate using only synthetic Telegram identities and an isolated store.
import assert from 'node:assert/strict';
import { ENV } from '../packages/lib/core/src/config';
import { handleUpdate } from '../packages/lib/core/src/telegram/handler';
import { companionStatus } from '../packages/lib/core/src/telegram/companion/scheduler';

const token = '42:offline';
const records = new Map<string, string>();
const roles = [
    { id: 10, name: '用户 10（非群管）', status: 'member' },
    { id: 11, name: '群主', status: 'creator' },
    { id: 12, name: '群管理员', status: 'administrator' },
    { id: 13, name: '普通成员', status: 'member' },
    { id: 1087968824, name: '群匿名管理员', status: 'anonymous' },
];
const chat = { id: -10090, type: 'supergroup' as const, title: 'offline' };
const sender = (role: typeof roles[number]) => ({ id: role.id, first_name: role.name, is_bot: role.status === 'anonymous' });
ENV.merge({ TELEGRAM_AVAILABLE_TOKENS: token, TELEGRAM_BOT_NAME: 'offlinebot', TELEGRAM_API_DOMAIN: 'https://tg.invalid',
    DATABASE: { get: async (k: string) => records.get(k) ?? null, put: async (k: string, v: string) => { records.set(k, v); }, delete: async (k: string) => { records.delete(k); } },
    GROUP_CHAT_BOT_ENABLE: true, GROUP_COMPANION_ENABLE: true, GROUP_COMPANION_CHATS: String(chat.id), CHAT_GROUP_WHITE_LIST: String(chat.id),
    SAFE_MODE: true, IS_POLLING_MODE: true, GROUP_PROACTIVE_ENABLE: true });
let id = 0;
let reply = '';
const originalFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
    const method = String(url).split('/').at(-1);
    if (method === 'getChatAdministrators') return Response.json({ ok: true, result: roles.filter(r => ['administrator', 'creator'].includes(r.status)).map(r => ({ status: r.status, user: sender(r) })) });
    if (method !== 'sendMessage') throw new Error(`Unexpected offline request ${method}`);
    reply = JSON.parse(String(init?.body)).text;
    return Response.json({ ok: true, result: { chat, text: reply, message_id: 5000 + id, date: Math.floor(Date.now() / 1000) } });
};
try {
    for (const admins of [[], ['10']]) {
        ENV.ADMIN_USER_IDS = admins;
        console.log(admins.length ? 'ADMIN_USER_IDS=10' : 'ADMIN_USER_IDS 未配置');
        for (const role of roles) {
            records.clear();
            const allowed = admins.includes(String(role.id)) || ['creator', 'administrator', 'anonymous'].includes(role.status);
            for (const text of ['.闭嘴', '.群友状态', '.说话']) {
                reply = '';
                const message = { chat, text, message_id: ++id, date: Math.floor(Date.now() / 1000), from: sender(role) };
                const res = await handleUpdate(token, { update_id: id, message });
                assert.ok(res?.ok, `No reply to ${text} for ${role.name}`);
                if (!allowed) assert.equal(reply, 'ERROR: Permission denied, admin only');
                else if (text === '.闭嘴') assert.match(reply, /永久暂停/);
                else if (text === '.群友状态') assert.match(reply, /永久静音/);
                else assert.match(reply, /已解除静音/);
                const state = await companionStatus(`42:${chat.id}`);
                assert.equal(state.muted_until, allowed && text !== '.说话' ? 'permanent' : null);
            }
            console.log(`${role.name}: ${allowed ? '允许' : '拒绝'}`);
        }
    }
    console.log(`PASS: ${id} command checks (.闭嘴 / .群友状态 / .说话)`);
} finally {
    globalThis.fetch = originalFetch;
}
