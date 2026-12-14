import type { WorkerContext } from '#/config';
import type * as Telegram from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { handleCallbackQuery } from './index';

// 回调按钮的鉴权: 管理员命令按钮(切模型)只有管理员能点。
// 之前没有测试, 而"匿名管理员"这条路径存在判定顺序问题。

const mockAnswerCallbackQuery = jest.fn(async (params: any) => new Response(JSON.stringify({
    ok: true,
    result: params?.text ?? '',
}), { status: 200, headers: { 'content-type': 'application/json' } }));

const mockGetChatAdministrators = jest.fn();
const mockEditMessageText = jest.fn(async () => new Response('{"ok":true}', { status: 200 }));

jest.mock('../api', () => ({
    createTelegramBotAPI: () => ({
        answerCallbackQuery: mockAnswerCallbackQuery,
        getChatAdministratorsWithReturns: mockGetChatAdministrators,
        editMessageText: mockEditMessageText,
        sendMessage: jest.fn(async () => new Response('{}', { status: 200 })),
        sendRichMessage: jest.fn(async () => new Response('{}', { status: 404 })),
    }),
}));

const ANONYMOUS_ADMIN_BOT_ID = 1087968824;

function createContext(): WorkerContext {
    return {
        SHARE_CONTEXT: { botToken: '42:t', botId: 42, chatHistoryKey: 'h', chatType: 'supergroup', groupAdminsKey: 'admins:-100' },
        USER_CONFIG: {
            OPENAI_API_KEY: ['sk-test'],
            OPENAI_CHAT_MODEL: 'gpt-test',
            AI_PROVIDER: 'openai',
        },
    } as unknown as WorkerContext;
}

function callbackFrom(userId: number, chatType = 'supergroup'): Telegram.CallbackQuery {
    return {
        id: 'cb1',
        from: { id: userId, is_bot: userId === ANONYMOUS_ADMIN_BOT_ID, first_name: 'u' },
        message: {
            message_id: 10,
            date: 1,
            chat: { id: -100, type: chatType, title: 'g' },
        },
        data: 'al:chat',
    } as unknown as Telegram.CallbackQuery;
}

beforeEach(() => {
    const store = new Map<string, string>();
    ENV.DATABASE = {
        get: async (k: string) => store.get(k) ?? null,
        put: async (k: string, v: string) => { store.set(k, v); },
        delete: async (k: string) => { store.delete(k); },
        listKeys: async (p: string) => [...store.keys()].filter(k => k.startsWith(p)),
    } as any;
    mockAnswerCallbackQuery.mockClear();
    mockGetChatAdministrators.mockClear();
    mockEditMessageText.mockClear();
    ENV.ADMIN_USER_IDS = ['123'];
});

describe('管理员鉴权', () => {
    it('白名单内的用户放行', async () => {
        mockGetChatAdministrators.mockResolvedValue({ result: [{ user: { id: 123 }, status: 'administrator' }] });
        await handleCallbackQuery(callbackFrom(123), createContext());
        const texts = mockAnswerCallbackQuery.mock.calls.map(c => String(c[0]?.text ?? ''));
        expect(texts.some(t => t.includes('Permission denied'))).toBe(false);
    });

    it('白名单外的普通成员被拒', async () => {
        mockGetChatAdministrators.mockResolvedValue({ result: [] });
        await handleCallbackQuery(callbackFrom(999), createContext());
        const texts = mockAnswerCallbackQuery.mock.calls.map(c => String(c[0]?.text ?? ''));
        expect(texts.some(t => t.includes('Permission denied'))).toBe(true);
    });

    it('匿名管理员即使不在白名单也应放行', async () => {
        // 群内「以群组身份发言」的匿名管理员, from.id 固定为 1087968824。
        // 配置了 ADMIN_USER_IDS 时, 它一定不在白名单里, 但它确实是管理员。
        mockGetChatAdministrators.mockResolvedValue({ result: [{ user: { id: ANONYMOUS_ADMIN_BOT_ID }, status: 'administrator' }] });
        await handleCallbackQuery(callbackFrom(ANONYMOUS_ADMIN_BOT_ID), createContext());
        const texts = mockAnswerCallbackQuery.mock.calls.map(c => String(c[0]?.text ?? ''));
        expect(texts.some(t => t.includes('Permission denied'))).toBe(false);
    });

    it('未配置白名单时回退到群角色判定', async () => {
        ENV.ADMIN_USER_IDS = [];
        mockGetChatAdministrators.mockResolvedValue({ result: [{ user: { id: 999 }, status: 'administrator' }] });
        await handleCallbackQuery(callbackFrom(999), createContext());
        const texts = mockAnswerCallbackQuery.mock.calls.map(c => String(c[0]?.text ?? ''));
        expect(texts.some(t => t.includes('Permission denied'))).toBe(false);
    });

    it('未配置白名单且群角色是普通成员 → 拒绝', async () => {
        ENV.ADMIN_USER_IDS = [];
        mockGetChatAdministrators.mockResolvedValue({ result: [] });
        await handleCallbackQuery(callbackFrom(999), createContext());
        const texts = mockAnswerCallbackQuery.mock.calls.map(c => String(c[0]?.text ?? ''));
        expect(texts.some(t => t.includes('Permission denied'))).toBe(true);
    });

    it('私聊里匿名管理员标记不生效(只有群聊有效)', async () => {
        mockGetChatAdministrators.mockResolvedValue({ result: [] });
        await handleCallbackQuery(callbackFrom(ANONYMOUS_ADMIN_BOT_ID, 'private'), createContext());
        const texts = mockAnswerCallbackQuery.mock.calls.map(c => String(c[0]?.text ?? ''));
        expect(texts.some(t => t.includes('Permission denied'))).toBe(true);
    });
});
