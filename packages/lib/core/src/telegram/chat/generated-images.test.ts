import type { WorkerContext } from '#/config';
import type * as Telegram from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { isGeneratedImage, recordGeneratedImage } from './generated-images';

// 生成图来源登记: ImageEditHandler 靠它判断"这张图是不是本 bot 生成的",
// 决定「回复这张图 = 二次编辑」还是「普通聊天」。
// 登记错了会导致别人发的图被当成本 bot 的图编辑, 或者自己的图改不了。

function createContext(botId = 42): WorkerContext {
    return {
        SHARE_CONTEXT: { botToken: '42:t', botId, chatHistoryKey: 'h', chatType: 'private' },
        USER_CONFIG: {},
    } as unknown as WorkerContext;
}

function msg(chatId: number, messageId: number): Telegram.Message {
    return {
        message_id: messageId,
        date: 1,
        chat: { id: chatId, type: 'private', first_name: 'u' },
    } as unknown as Telegram.Message;
}

function okResponse(messageId: number): Response {
    return new Response(JSON.stringify({ ok: true, result: { message_id: messageId } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
    });
}

function failResponse(status = 400, body: any = { ok: false, description: 'bad' }): Response {
    return new Response(JSON.stringify(body), {
        status,
        headers: { 'content-type': 'application/json' },
    });
}

let store: Map<string, string>;

beforeEach(() => {
    store = new Map();
    ENV.DATABASE = {
        get: async (k: string) => store.get(k) ?? null,
        put: async (k: string, v: string) => { store.set(k, v); },
        delete: async (k: string) => { store.delete(k); },
        listKeys: async (p: string) => [...store.keys()].filter(k => k.startsWith(p)),
    } as any;
    jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('登记生成图', () => {
    it('发送成功时按 bot+chat+消息 id 登记', async () => {
        await recordGeneratedImage(okResponse(500), msg(111, 100), createContext());
        expect(store.get('generated-image:42:111:500')).toBe('1');
    });

    it('发送失败(非 200)不登记', async () => {
        await recordGeneratedImage(failResponse(400), msg(111, 100), createContext());
        expect(store.size).toBe(0);
    });

    it('hTTP 200 但 body.ok=false 不登记', async () => {
        await recordGeneratedImage(failResponse(200, { ok: false }), msg(111, 100), createContext());
        expect(store.size).toBe(0);
    });

    it('body 里没有 message_id 不登记', async () => {
        await recordGeneratedImage(failResponse(200, { ok: true, result: {} }), msg(111, 100), createContext());
        expect(store.size).toBe(0);
    });

    it('响应体不是 JSON 时只记错误, 不抛', async () => {
        const bad = new Response('not json', { status: 200 });
        await expect(recordGeneratedImage(bad, msg(111, 100), createContext())).resolves.toBeUndefined();
        expect(store.size).toBe(0);
    });

    it('登记的是 result.message_id 而不是原消息 id', async () => {
        // 生成图是 bot 新发的一条消息, 原消息只是触发者
        await recordGeneratedImage(okResponse(777), msg(111, 100), createContext());
        expect(store.has('generated-image:42:111:777')).toBe(true);
        expect(store.has('generated-image:42:111:100')).toBe(false);
    });
});

describe('核对生成图来源', () => {
    it('登记过的返回 true', async () => {
        store.set('generated-image:42:111:500', '1');
        expect(await isGeneratedImage(msg(111, 500), createContext())).toBe(true);
    });

    it('没登记过的返回 false', async () => {
        expect(await isGeneratedImage(msg(111, 999), createContext())).toBe(false);
    });

    it('不同 chat 的同号消息互不影响', async () => {
        store.set('generated-image:42:111:500', '1');
        expect(await isGeneratedImage(msg(222, 500), createContext())).toBe(false);
    });

    it('不同 bot 的同号消息互不影响', async () => {
        store.set('generated-image:42:111:500', '1');
        expect(await isGeneratedImage(msg(111, 500), createContext(99))).toBe(false);
    });

    it('存储读失败时返回 false(不误判成生成图)', async () => {
        ENV.DATABASE.get = async () => {
            throw new Error('kv down');
        };
        expect(await isGeneratedImage(msg(111, 500), createContext())).toBe(false);
    });
});
