import type { Message } from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { clearMediaGroupCachesForTest } from '../chat/media-group';
import { handleUpdate } from '../handler';
import { recentFeed } from './feed';
import { gateEvaluate } from './gate';
import { cancelProactive, companionStatus } from './scheduler';

jest.mock('./gate', () => ({ gateEvaluate: jest.fn() }));
const gate = jest.mocked(gateEvaluate);
const token = '42:offline';
const chat = { id: -404, title: 'offline', type: 'supergroup', is_forum: true } as const;
const topic = '42:-404:7';
const photo = [{ file_id: 'test-photo', file_unique_id: 'unique', width: 1, height: 1 }];
const originalFetch = globalThis.fetch;
const calls: string[] = [];
const sent: string[] = [];
let updateId = 0;

async function deliver(id: number, text: string, extra: Partial<Message> = {}) {
    const message: Message = { chat, message_id: id, date: Math.floor(Date.now() / 1000), text,
        from: { id: 11, first_name: '群友', is_bot: false }, is_topic_message: true, message_thread_id: 7, ...extra };
    const response = await handleUpdate(token, { update_id: ++updateId, message });
    if (response && !response.ok) throw new Error(await response.text());
}
function mention(id: number) {
    return deliver(id, '@mybot 不用画了', { entities: [{ type: 'mention', offset: 0, length: 6 }] });
}

beforeEach(() => {
    jest.useFakeTimers();
    calls.length = sent.length = 0;
    gate.mockReset().mockResolvedValue(null);
    const store = new Map<string, string>();
    ENV.merge({ DATABASE: {
        get: async (key: string) => store.get(key) ?? null,
        put: async (key: string, value: string) => { store.set(key, value); },
        delete: async (key: string) => { store.delete(key); },
    }, TELEGRAM_AVAILABLE_TOKENS: token, TELEGRAM_BOT_NAME: 'mybot', CHAT_GROUP_WHITE_LIST: '-404',
    GROUP_COMPANION_ENABLE: true, GROUP_CHAT_BOT_ENABLE: true, GROUP_COMPANION_CHATS: '-404',
    IS_POLLING_MODE: true, SAFE_MODE: true, GROUP_PROACTIVE_ENABLE: true, GROUP_PROACTIVE_DRY_RUN: false,
    GROUP_PROACTIVE_DEBOUNCE_MS: 10, GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE: true, IMAGE_EDIT_ON_REPLY: true,
    OPENAI_API_KEY: 'offline', IMAGE_API_KEY: 'offline', IMAGE_API_BASE: 'https://offline.invalid/v1' });
    globalThis.fetch = async (input, init) => {
        const url = String(input);
        if (url.includes('/file/bot')) return new Response(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aB8AAAAASUVORK5CYII=', 'base64'));
        const method = url.split('/').at(-1)!;
        calls.push(method);
        const ok = (result: unknown) => Response.json({ ok: true, result });
        if (method === 'getFile') return ok({ file_path: 'image.png' });
        if (method === 'completions') return Response.json({ choices: [{ message: { role: 'assistant', content: '好的，不画了' }, finish_reason: 'stop' }] });
        if (method === 'sendMessage') {
            const body = JSON.parse(String(init?.body));
            sent.push(body.text);
            return ok({ chat, date: Math.floor(Date.now() / 1000), message_id: 9000 + updateId, message_thread_id: body.message_thread_id, text: body.text });
        }
        throw new Error(`Unexpected offline request: ${method}`);
    };
});
afterEach(() => {
    globalThis.fetch = originalFetch;
    clearMediaGroupCachesForTest();
    cancelProactive(topic);
    cancelProactive('42:-404:8');
    jest.useRealTimers();
});

it.each(['加上滤镜反而显得很假', '加上水印要多久', '加上滤镜会不会失真', '修改这张图花多长时间'])('只聊天、不改图、不预占额度：%s', async text => {
    ENV.GROUP_PROACTIVE_ENABLE = false;
    await ENV.DATABASE.put('generated-image:42:-404:100', '1');
    await deliver(101, text, { reply_to_message: { chat, date: 1, message_id: 100, message_thread_id: 7,
        from: { id: 42, is_bot: true, first_name: 'mybot' }, photo } });
    expect(calls).toEqual(['getFile', 'completions', 'sendMessage']);
    expect(await ENV.DATABASE.get('companion:image-budget:42:-404')).toBeNull();
});

async function expectOnlyPassiveReply() {
    await jest.advanceTimersByTimeAsync(4000);
    expect(gate).not.toHaveBeenCalled();
    expect(sent).toEqual(['好的，不画了']);
    expect(calls).toEqual(['completions', 'sendMessage']);
    expect(await companionStatus('42:-404')).toMatchObject({ images_day: 0, sent_last_hour: 0 });
}

it('相册合并期间被点名，旧相册只入流', async () => {
    const album = [1, 2].map(id => deliver(id, '', { text: undefined, photo, media_group_id: 'album-404', caption: id === 1 ? '谁能画只猫？' : undefined }));
    await jest.advanceTimersByTimeAsync(100);
    await mention(3);
    await jest.advanceTimersByTimeAsync(1500);
    await Promise.all(album);
    expect(recentFeed(topic).some(entry => entry.id === 1 && entry.files.length > 0)).toBe(true);
    await expectOnlyPassiveReply();
});

it('SAFE_MODE 去重期间被点名，旧消息不能重新入队', async () => {
    const put = ENV.DATABASE.put;
    let resume!: () => void;
    const barrier = new Promise<void>(resolve => { resume = resolve; });
    let blocked = false;
    ENV.DATABASE.put = async (key, value, info) => {
        if (key.startsWith('processed:') && key.endsWith('/11')) {
            blocked = true;
            await barrier;
        }
        await put(key, value, info);
    };
    const earlier = deliver(11, '谁能画只猫？');
    await jest.advanceTimersByTimeAsync(1);
    try {
        expect(blocked).toBe(true);
        await mention(12);
    } finally { resume(); }
    await earlier;
    await expectOnlyPassiveReply();
});

it('迟到的旧消息不取消点名后的新候选', async () => {
    await mention(22);
    await deliver(23, '新的问题');
    await deliver(21, '迟到的旧问题');
    await jest.advanceTimersByTimeAsync(20);
    expect(gate).toHaveBeenCalledTimes(1);
    expect(gate.mock.calls[0][2]).toEqual([23]);
});

it('点名不阻断同群其他话题', async () => {
    await mention(32);
    await deliver(31, '另一个话题的问题', { message_thread_id: 8 });
    await jest.advanceTimersByTimeAsync(20);
    expect(gate).toHaveBeenCalledTimes(1);
    expect(gate.mock.calls[0][2]).toEqual([31]);
});
