import type { Message } from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { clearMediaGroupCachesForTest, recordMediaGroupImages } from '../chat/media-group';
import { handleUpdate } from '../handler';
import { classifyEditIntent } from './edit-intent';
import { recentFeed } from './feed';
import { gateEvaluate } from './gate';
import { cancelProactive, companionStatus } from './scheduler';

jest.mock('./gate', () => ({ gateEvaluate: jest.fn() }));
const gate = jest.mocked(gateEvaluate);
const token = '42:offline';
const admin = { id: 10, is_bot: false, first_name: 'Admin' };
const user = { id: 11, is_bot: false, first_name: 'A' };
const originalFetch = globalThis.fetch;
const calls: string[] = [];
let chatId = -550;
let updateId = 0;
const chatKey = () => `42:${chatId}`;
const group = () => ({ id: chatId, type: 'supergroup' as const, title: 'offline', is_forum: true });
const photo = [{ file_id: 'test-image', file_unique_id: 'test-id', width: 1, height: 1 }];

async function post(id: number, text: string, extra: Partial<Message> = {}) {
    const message: Message = { chat: group(), message_id: id, date: Math.floor(Date.now() / 1000), text, from: user, is_topic_message: true, message_thread_id: 7, ...extra };
    const response = await handleUpdate(token, { update_id: ++updateId, message });
    if (response && !response.ok)
        throw new Error(await response.text());
    return response;
}

beforeEach(() => {
    jest.useFakeTimers();
    chatId--;
    calls.length = 0;
    gate.mockReset().mockResolvedValue(null);
    const kv = new Map<string, string>();
    ENV.merge({
        DATABASE: {
            get: async (key: string) => kv.get(key) ?? null,
            put: async (key: string, value: string) => { kv.set(key, value); },
            delete: async (key: string) => { kv.delete(key); },
        },
        TELEGRAM_AVAILABLE_TOKENS: token,
        TELEGRAM_BOT_NAME: 'mybot',
        ADMIN_USER_IDS: '10',
        CHAT_GROUP_WHITE_LIST: String(chatId),
        GROUP_COMPANION_CHATS: String(chatId),
        GROUP_CHAT_BOT_ENABLE: true,
        GROUP_COMPANION_ENABLE: true,
        SAFE_MODE: true,
        GROUP_PROACTIVE_ENABLE: true,
        IS_POLLING_MODE: true,
        GROUP_PROACTIVE_DRY_RUN: false,
        GROUP_PROACTIVE_DEBOUNCE_MS: 5000,
        GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE: true,
        IMAGE_EDIT_ON_REPLY: true,
        GROUP_AUTO_IMAGE_ENABLE: true,
        OPENAI_API_KEY: 'offline',
        IMAGE_API_KEY: 'offline',
        IMAGE_API_BASE: 'https://offline.invalid/v1',
    });
    globalThis.fetch = async (input, init) => {
        const url = String(input);
        if (url.includes('/file/bot'))
            return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aB8AAAAASUVORK5CYII=', 'base64'));
        const method = url.split('/').at(-1)!;
        calls.push(method);
        if (method === 'getFile')
            return Response.json({ ok: true, result: { file_path: 'offline.png' } });
        if (method === 'completions')
            return Response.json({ choices: [{ message: { role: 'assistant', content: '普通聊天' }, finish_reason: 'stop' }] });
        if (method === 'sendMessage') {
            const body = JSON.parse(String(init?.body));
            return Response.json({ ok: true, result: { message_id: 9000 + updateId, chat: group(), message_thread_id: body.message_thread_id, date: Math.floor(Date.now() / 1000), text: body.text } });
        }
        throw new Error(`Unexpected offline request ${method}`);
    };
});

afterEach(() => {
    globalThis.fetch = originalFetch;
    clearMediaGroupCachesForTest();
    for (const topic of [7, 8]) cancelProactive(`${chatKey()}:${topic}`);
    jest.useRealTimers();
});

it.each(['换成黑白不如原图自然', '去掉背景没必要', '加个水印有啥用', '去掉水印收费不'])('只聊天，零改图、零配额：%s', async (text) => {
    ENV.GROUP_PROACTIVE_ENABLE = false;
    await ENV.DATABASE.put(`generated-image:${chatKey()}:100`, '1');
    await post(101, text, { reply_to_message: { message_id: 100, date: 1, chat: group(), message_thread_id: 7, from: { id: 42, first_name: 'mybot', is_bot: true }, photo } });
    expect(calls).toEqual(['getFile', 'completions', 'sendMessage']);
    expect(await ENV.DATABASE.get(`companion:image-budget:${chatKey()}`)).toBeNull();
});

it('明确指令仍可编辑，模糊修改先追问', () => {
    expect(['再加副墨镜', '把背景换成蓝色', '去掉右下角的水印', '改一下'].map(classifyEditIntent))
        .toEqual(['edit', 'edit', 'edit', 'clarify']);
});

it.each(['administrator', 'creator'])('配置 Bot 白名单后，本群 %s 仍可管理本群，但不能管理其他群', async (status) => {
    const other = { ...group(), id: chatId - 10000 };
    ENV.CHAT_GROUP_WHITE_LIST = ENV.GROUP_COMPANION_CHATS = [String(chatId), String(other.id)];
    await ENV.DATABASE.put(`group_admin:${chatId}`, JSON.stringify([{ user, status }]));
    await ENV.DATABASE.put(`group_admin:${other.id}`, JSON.stringify([{ user: admin, status: 'creator' }]));
    await post(1, '.闭嘴');
    expect((await companionStatus(chatKey())).muted_until).toBe('permanent');
    const panel = await post(2, '.群友状态');
    expect((await panel!.json()).result.text).toContain('永久静音');
    for (const [i, command] of ['.闭嘴', '.群友状态', '.说话'].entries()) {
        const denied = await post(i + 3, command, { chat: other });
        expect((await denied!.json()).result.text).toContain('Permission denied');
    }
    expect((await companionStatus(`42:${other.id}`)).muted_until).toBeNull();
    expect((await companionStatus(chatKey())).muted_until).toBe('permanent');
    await post(6, '.说话');
    expect((await companionStatus(chatKey())).muted_until).toBeNull();
    await post(7, '.闭嘴 10');
    expect((await companionStatus(chatKey())).muted_until).toBe(Date.now() + 600_000);
});

it.each(['/models', '/imgmodels', '/system'])('本群管理员不在 Bot 白名单时不能执行 %s', async (command) => {
    await ENV.DATABASE.put(`group_admin:${chatId}`, JSON.stringify([{ user, status: 'administrator' }]));
    const response = await post(1, command);
    expect((await response!.json()).result.text).toContain('Permission denied');
});

it('无法获取群角色时不解除静音，Bot 管理员不依赖群角色查询', async () => {
    await post(1, '.闭嘴', { from: admin });
    expect(calls).toEqual(['sendMessage']);
    const denied = await post(2, '.说话');
    expect(calls).toContain('getChatAdministrators');
    expect((await denied!.json()).result.text).toContain('ERROR:');
    expect((await companionStatus(chatKey())).muted_until).toBe('permanent');
});

it('无参数 .闭嘴 取消待发任务，永久静音不随群状态更新而过期，.说话 后只评估新消息', async () => {
    const writes = jest.spyOn(ENV.DATABASE, 'put');
    await post(1, '有人知道答案吗？');
    const confirmation = await post(2, '.闭嘴  ', { from: admin });
    expect((await confirmation!.json()).result.text).toContain('永久');
    // A direct reply still works and resets the cooldown in the same persisted state.
    await post(3, '你好', { reply_to_message: { chat: group(), message_id: 100, message_thread_id: 7, date: 1, from: { id: 42, first_name: 'mybot', is_bot: true }, text: '你好' } });
    expect(calls).toContain('completions');
    const stateWrites = writes.mock.calls.filter(([key]) => key === `companion:state:${chatKey()}`);
    expect(stateWrites).toHaveLength(2);
    for (const [, , options] of stateWrites) {
        expect(options?.expirationTtl).toBeUndefined();
        expect(options?.expiration).toBeUndefined();
    }
    await jest.advanceTimersByTimeAsync(30 * 86400_000);
    expect((await companionStatus(chatKey())).muted_until).toBe('permanent');
    const panel = await statusPanel(4);
    expect(panel).toContain('永久静音');
    expect(panel).toContain('.说话');
    expect(panel).not.toContain('muted_until');
    await post(5, '有人能帮忙吗？', { message_thread_id: 8 });
    await jest.advanceTimersByTimeAsync(6000);
    expect(gate).not.toHaveBeenCalled();
    await post(6, '.说话', { from: admin });
    expect((await companionStatus(chatKey())).muted_until).toBeNull();
    await post(7, '现在有人能帮忙吗？', { message_thread_id: 8 });
    await jest.advanceTimersByTimeAsync(6000);
    expect(gate).toHaveBeenCalledTimes(1);
    expect(gate.mock.calls[0][2]).toEqual([7]);
});

it('.闭嘴 10 可替换永久静音，恰好 10 分钟后到期', async () => {
    await post(1, '.闭嘴', { from: admin });
    await post(2, '.闭嘴 10', { from: admin });
    const until = Date.now() + 600_000;
    expect((await companionStatus(chatKey())).muted_until).toBe(until);
    await jest.advanceTimersByTimeAsync(599_999);
    expect((await companionStatus(chatKey())).muted_until).toBe(until);
    await jest.advanceTimersByTimeAsync(1);
    expect((await companionStatus(chatKey())).muted_until).toBeNull();
});

it('永久静音可替换定时静音，非法分钟数不改变静音状态', async () => {
    await post(1, '.闭嘴 10', { from: admin });
    await post(2, '.闭嘴', { from: admin });
    for (const [index, arg] of ['0', '-1', '1.5', '10081', 'abc'].entries()) {
        const response = await post(index + 3, `.闭嘴 ${arg}`, { from: admin });
        expect((await response!.json()).result.text).toContain('用法');
    }
    await jest.advanceTimersByTimeAsync(600_001);
    expect((await companionStatus(chatKey())).muted_until).toBe('permanent');
});

async function statusPanel(id: number): Promise<string> {
    const response = await post(id, '.群友状态', { from: admin });
    return (await response!.json()).result.text;
}

it('状态面板区分定时静音、到期和影子模式，查询不触发模型', async () => {
    ENV.GROUP_PROACTIVE_DRY_RUN = true;
    await post(1, '.闭嘴 10', { from: admin });
    await jest.advanceTimersByTimeAsync(61_000);
    const muted = await statusPanel(2);
    expect(muted).toContain('定时静音');
    expect(muted).toContain('8分59秒');
    expect(muted).toContain('.说话');
    await jest.advanceTimersByTimeAsync(539_000);
    const panel = await statusPanel(3);
    expect(panel).toContain('影子模式');
    expect(panel).toContain('只判断，不主动发言');
    expect(panel).toContain('未静音');
    expect(panel).not.toContain('.说话');
    expect(calls).toEqual(['sendMessage', 'sendMessage', 'sendMessage']);
    expect(gate).not.toHaveBeenCalled();
});

it('状态面板展示本群滚动用量、实际配置上限、冷却和限额原因', async () => {
    const now = Date.now();
    await ENV.DATABASE.put(`companion:state:${chatKey()}`, JSON.stringify({ mutedUntil: 0, sentAt: [now - 171_000], unanswered: 1 }));
    await ENV.DATABASE.put(`companion:gate-budget:${chatKey()}`, JSON.stringify([
        { at: now, tokens: 12000 },
        { at: now - 7200_000, tokens: 345 },
        { at: now - 90000_000, tokens: 100 },
    ]));
    await ENV.DATABASE.put(`companion:image-budget:${chatKey()}`, JSON.stringify([
        { createdAt: now, status: 'committed' },
        { createdAt: now - 7200_000, status: 'reserved' },
        { createdAt: now, status: 'released' },
    ]));
    const previous = ENV.GROUP_PROACTIVE_GATE_MAX_PER_HOUR;
    try {
        ENV.GROUP_PROACTIVE_GATE_MAX_PER_HOUR = 7;
        const panel = await statusPanel(1);
        expect(panel).toContain('2分9秒');
        expect(panel).toContain('主动发言：1 / 5 次');
        expect(panel).toContain('插话判断：1 / 7 次');
        expect(panel).toContain('插话判断：2 / 150 次');
        expect(panel).toContain('12,345 / 200,000 Token');
        expect(panel).toContain('生图与改图：1 / 3 张');
        expect(panel).toContain('生图与改图：2 / 12 张');
        expect(panel).not.toMatch(/true|false|null|muted_until|gate_calls/);
        await jest.advanceTimersByTimeAsync(130_000);
        expect(await statusPanel(2)).toContain('主动插话待命');
        ENV.GROUP_PROACTIVE_GATE_MAX_PER_HOUR = 1;
        expect(await statusPanel(3)).toContain('插话判断已达上限');
        ENV.IS_POLLING_MODE = false;
        expect(await statusPanel(4)).toContain('仅长轮询支持主动插话');
    } finally {
        ENV.GROUP_PROACTIVE_GATE_MAX_PER_HOUR = previous;
    }
});

async function expectNoReplay(thread: number, oldId: number) {
    await jest.advanceTimersByTimeAsync(6000);
    expect(recentFeed(`${chatKey()}:${thread}`).some(item => item.id === oldId)).toBe(true);
    expect(gate).not.toHaveBeenCalled();
    expect(calls).toEqual(['sendMessage', 'sendMessage']);
    expect(await companionStatus(chatKey())).toMatchObject({ muted_until: null, sent_last_hour: 0, images_day: 0 });
}

it('相册收集期间静音再解禁，旧相册仅入流', async () => {
    const album = [1, 2].map(id => post(id, '', { media_group_id: 'v5-album', photo, text: undefined, caption: id === 1 ? '谁能画只猫？' : undefined }));
    await jest.advanceTimersByTimeAsync(100);
    await post(3, '.闭嘴 5', { from: admin });
    expect((await companionStatus(chatKey())).muted_until).toBeTruthy();
    await post(4, '.说话', { from: admin });
    expect(recentFeed(`${chatKey()}:7`)).toHaveLength(0);
    await jest.advanceTimersByTimeAsync(1600);
    await Promise.all(album);
    await expectNoReplay(7, 1);
});

it('静音期收到求图，防抖结束前解禁也不补发', async () => {
    await post(1, '.闭嘴 5', { from: admin });
    await post(2, '谁能画只猫？');
    expect((await companionStatus(chatKey())).muted_until).toBeTruthy();
    await post(3, '.说话', { from: admin });
    await expectNoReplay(7, 2);
});

it('静音跨话题生效，解禁后只有新消息进入 Gate', async () => {
    await post(1, '.闭嘴 5', { from: admin });
    await post(3, '.说话', { from: admin });
    await post(4, '谁能画只小狗？', { message_thread_id: 8 });
    await post(2, '谁能画只猫？', { message_thread_id: 8 });
    await jest.advanceTimersByTimeAsync(5100);
    expect(gate).toHaveBeenCalledTimes(1);
    expect(gate.mock.calls[0][2]).toEqual([4]);
});

it('触发前缀单独发、引用群友消息时，把被引用内容作为当前问题', async () => {
    let body = '';
    const baseFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
        if (String(input).includes('completions'))
            body = String(init?.body);
        return baseFetch(input, init);
    };
    await post(101, '.小助手', { reply_to_message: { message_id: 100, date: 1, chat: group(), message_thread_id: 7, from: { id: 99, is_bot: false, first_name: '厨师' }, text: 'ebpf的价值到底是啥？' } });
    expect(body).toContain('ebpf的价值到底是啥？');
    expect(body).not.toMatch(/"current":\{[^}]*"text":""/);
});

it('回复带图消息时读取引用图片，即使 reply_to_message 没有 message_thread_id', async () => {
    let body = '';
    const baseFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
        if (String(input).includes('completions'))
            body = String(init?.body);
        return baseFetch(input, init);
    };
    await post(101, '.小助手 这个', { reply_to_message: { message_id: 100, date: 1, chat: group(), from: { id: 99, is_bot: false, first_name: '厨师' }, photo } });
    expect(body).toContain('"type":"image_url"');
});

it('回复相册中的一张图片时补齐同组全部图片', async () => {
    let body = '';
    recordMediaGroupImages('v5-reply-album', ['img-a', 'img-b'], chatId, 42);
    const baseFetch = globalThis.fetch;
    globalThis.fetch = async (input, init) => {
        if (String(input).includes('completions'))
            body = String(init?.body);
        return baseFetch(input, init);
    };
    await post(102, '.小助手 这个', { reply_to_message: { message_id: 101, date: 1, chat: group(), media_group_id: 'v5-reply-album', from: { id: 99, is_bot: false, first_name: '厨师' }, photo } });
    expect((body.match(/"type":"image_url"/g) ?? []).length).toBeGreaterThanOrEqual(2);
});
