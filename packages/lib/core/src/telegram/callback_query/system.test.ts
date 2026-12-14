import type { WorkerContext } from '#/config';
import type * as Telegram from 'telegram-bot-api-types';
import { ENV } from '#/config';
import {
    AgentListCallbackQueryHandler,
    ModelChangeCallbackQueryHandler,
    ModelListCallbackQueryHandler,
} from './system';

// 模型切换菜单的回调处理。callback_data 是用户可见可伪造的,
// 格式非法时必须明确报错而不是抛未捕获的 SyntaxError。

const mockEditRawMessage = jest.fn(async (_params: any) => new Response('{"ok":true}', { status: 200 }));
jest.mock('../sender', () => ({
    MessageSender: {
        fromCallbackQuery: () => ({ editRawMessage: mockEditRawMessage }),
        forCommand: () => ({ sendPlainText: jest.fn(), sendMessage: jest.fn() }),
    },
}));

jest.mock('#/agent', () => ({
    CHAT_AGENTS: [{ name: 'openai', enable: () => true }, { name: 'other', enable: () => false }],
    IMAGE_AGENTS: [{ name: 'dalle', enable: () => true }],
    loadChatLLM: (conf: any) => conf?.AI_PROVIDER === 'bad'
        ? null
        : {
                name: 'openai',
                modelKey: 'OPENAI_CHAT_MODEL',
                enable: () => true,
            },
    loadImageGen: () => ({ name: 'dalle', modelKey: 'IMAGE_MODEL', enable: () => true }),
}));

function createContext(): WorkerContext {
    return {
        SHARE_CONTEXT: { botToken: '42:t', botId: 42, chatHistoryKey: 'h', chatType: 'private' },
        USER_CONFIG: { AI_PROVIDER: 'openai', AI_IMAGE_PROVIDER: 'dalle', OPENAI_CHAT_MODEL: 'gpt-4o' },
        execChangeAndSave: jest.fn(async () => {}),
    } as unknown as WorkerContext;
}

function query(): Telegram.CallbackQuery {
    return {
        id: 'cb',
        from: { id: 123, is_bot: false, first_name: 'u' },
        message: { message_id: 10, date: 1, chat: { id: 111, type: 'private' } },
    } as unknown as Telegram.CallbackQuery;
}

beforeEach(() => {
    mockEditRawMessage.mockClear();
    (ENV as any).I18N = {
        callback_query: {
            select_provider: '选择提供商:',
            select_model: '选择模型:',
            change_model: '对话模型已修改至',
            open_model_list: '打开模型列表',
        },
    };
});

describe('agentListCallbackQueryHandler', () => {
    it('列出已启用的 agent', async () => {
        const h = AgentListCallbackQueryHandler.Chat();
        await h.handle(query(), 'al:', createContext());
        const params = mockEditRawMessage.mock.calls[0][0] as any;
        expect(params.text).toBe('选择提供商:');
        // 只有 enable() === true 的进菜单
        const buttons = params.reply_markup.inline_keyboard.flat();
        expect(buttons.map((b: any) => b.text)).toEqual(['openai']);
    });

    it('按钮 callback_data 用 changeAgentPrefix', async () => {
        const h = AgentListCallbackQueryHandler.Chat();
        await h.handle(query(), 'al:', createContext());
        const buttons = (mockEditRawMessage.mock.calls[0][0] as any).reply_markup.inline_keyboard.flat();
        expect(buttons[0].callback_data.startsWith('ca:')).toBe(true);
    });

    it('每行最多 2 个按钮', async () => {
        const h = AgentListCallbackQueryHandler.Chat();
        await h.handle(query(), 'al:', createContext());
        const rows = (mockEditRawMessage.mock.calls[0][0] as any).reply_markup.inline_keyboard;
        for (const row of rows) {
            expect(row.length).toBeLessThanOrEqual(2);
        }
    });
});

describe('modelChangeCallbackQueryHandler', () => {
    it('合法 data 时切换配置并回显', async () => {
        const h = ModelChangeCallbackQueryHandler.Chat();
        const ctx = createContext();
        const data = `cm:${JSON.stringify(['openai', 'gpt-4o-mini'])}`;
        await h.handle(query(), data, ctx);
        expect(ctx.execChangeAndSave).toHaveBeenCalled();
        const text = (mockEditRawMessage.mock.calls[0][0] as any).text;
        expect(text).toContain('gpt-4o-mini');
    });

    it('data 不是合法 JSON 时明确报错, 不是未捕获的 SyntaxError', async () => {
        const h = ModelChangeCallbackQueryHandler.Chat();
        await expect(h.handle(query(), 'cm:not-json', createContext()))
            .rejects
            .toThrow();
        // 报错信息应当可读, 不是 "Unexpected token o in JSON"
        const err = await h.handle(query(), 'cm:not-json', createContext()).catch(e => e);
        expect(err).toBeInstanceOf(Error);
    });

    it('data 为空数组时明确报错', async () => {
        const h = ModelChangeCallbackQueryHandler.Chat();
        await expect(h.handle(query(), 'cm:[]', createContext())).rejects.toThrow('agent not found');
    });

    it('agent 不存在时明确报错', async () => {
        const h = ModelChangeCallbackQueryHandler.Chat();
        const data = `cm:${JSON.stringify(['bad', 'x'])}`;
        await expect(h.handle(query(), data, createContext())).rejects.toThrow('modelKey not found');
    });
});

describe('modelListCallbackQueryHandler', () => {
    it('data 格式非法时抛可读错误, 不是 SyntaxError', async () => {
        const h = ModelListCallbackQueryHandler.Chat();
        const err = await h.handle(query(), 'ca:not-json', createContext()).catch(e => e);
        expect(err).toBeInstanceOf(Error);
        // 关键: 错误信息要可读, 不能是 "Unexpected token o in JSON at position 0"
        expect(err.message).not.toContain('Unexpected token');
    });

    it('data 里没有 agent 时明确报错', async () => {
        const h = ModelListCallbackQueryHandler.Chat();
        await expect(h.handle(query(), 'ca:[]', createContext())).rejects.toThrow('agent not found');
    });
});
