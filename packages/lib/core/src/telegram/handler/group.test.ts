import type { WorkerContext } from '#/config';
import type * as Telegram from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { GroupMention } from './group';
import { StopMessageHandling } from './types';

// GroupMention 是群聊入口的守门人: 决定哪条消息会进 LLM、哪条被拦。
// 之前没有专门测试, 只有 paths.test.ts 间接覆盖。

const mockGetMe = jest.fn(async () => ({ result: { username: 'my_bot' } }));
jest.mock('../api', () => ({
    createTelegramBotAPI: () => ({ getMeWithReturns: mockGetMe }),
}));

function createContext(overrides: Record<string, any> = {}): WorkerContext {
    return {
        SHARE_CONTEXT: { botToken: '42:t', botId: 42, botName: 'my_bot', chatHistoryKey: 'h', chatType: 'supergroup' },
        USER_CONFIG: {},
        ...overrides,
    } as unknown as WorkerContext;
}

const CHAT = { id: -100, type: 'supergroup', title: 'g' } as const;
const USER = { id: 111, is_bot: false, first_name: 'u' };

function msg(fields: Partial<Telegram.Message> = {}): Telegram.Message {
    return { message_id: 1, date: 1, chat: CHAT, from: USER, ...fields } as unknown as Telegram.Message;
}

const handler = new GroupMention();

beforeEach(() => {
    ENV.GROUP_TRIGGER_PREFIX = '.小助手';
    mockGetMe.mockClear();
});

async function expectReject(message: Telegram.Message, context = createContext(), reason?: string) {
    await expect(handler.handle(message, context)).rejects.toBeInstanceOf(StopMessageHandling);
    if (reason) {
        await expect(handler.handle(message, context)).rejects.toThrow(reason);
    }
}

describe('群聊触发前缀', () => {
    it('前缀后有内容 → 触发, 并剥掉前缀', async () => {
        const m = msg({ text: '.小助手 你好' });
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
        expect(m.text).toBe('你好');
    });

    it('前缀后无内容但有回复 → 触发', async () => {
        const m = msg({ text: '.小助手', reply_to_message: msg({ message_id: 9, text: '原话' }) });
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
    });

    it('前缀后无内容但有图 → 触发', async () => {
        const m = msg({
            text: '.小助手',
            photo: [{ file_id: 'f1', file_unique_id: 'u1', width: 10, height: 10 }],
        });
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
    });

    it('前缀后无内容且无回复无图 → 不触发', async () => {
        await expectReject(msg({ text: '.小助手' }), createContext(), 'Not mention');
    });

    it('前缀出现在 caption 里也生效', async () => {
        const m = msg({
            caption: '.小助手 这张图',
            photo: [{ file_id: 'f1', file_unique_id: 'u1', width: 10, height: 10 }],
        });
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
        expect(m.caption).toBe('这张图');
    });

    it('没配前缀时只认 @bot', async () => {
        ENV.GROUP_TRIGGER_PREFIX = '';
        await expectReject(msg({ text: '.小助手 你好' }), createContext(), 'Not mention');
    });
});

describe('@bot 触发', () => {
    it('mention entity 指向本 bot → 触发并去掉 @', async () => {
        const text = '@my_bot 你好';
        const m = msg({ text, entities: [{ type: 'mention', offset: 0, length: 7 }] as any });
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
        expect(m.text).toBe('你好');
    });

    it('mention 指向别的 bot → 不触发', async () => {
        const text = '@other_bot 你好';
        const m = msg({ text, entities: [{ type: 'mention', offset: 0, length: 10 }] as any });
        await expectReject(m, createContext(), 'Not mention');
    });

    it('text_mention 用 id 匹配', async () => {
        const text = '你好';
        const m = msg({
            text,
            entities: [{ type: 'text_mention', offset: 0, length: 2, user: { id: 42 } }] as any,
        });
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
    });
});

describe('群聊斜杠命令拦截', () => {
    it('已知命令无后缀 → 放行', async () => {
        const text = '/clear';
        const m = msg({ text, entities: [{ type: 'bot_command', offset: 0, length: 6 }] as any });
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
    });

    it('已知命令 @ 本 bot → 放行并剥掉后缀', async () => {
        const text = '/clear@my_bot';
        const m = msg({ text, entities: [{ type: 'bot_command', offset: 0, length: 13 }] as any });
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
        expect(m.text).toBe('/clear');
    });

    it('已知命令 @ 别的 bot → 拦截', async () => {
        const text = '/clear@other_bot';
        const m = msg({ text, entities: [{ type: 'bot_command', offset: 0, length: 16 }] as any });
        await expectReject(m, createContext(), 'Ignore command for other bot');
    });

    it('未知命令 → 拦截(哪怕 @ 本 bot)', async () => {
        const text = '/gugugaga@my_bot';
        const m = msg({ text, entities: [{ type: 'bot_command', offset: 0, length: 16 }] as any });
        await expectReject(m, createContext(), 'Ignore unknown command');
    });

    it('句中出现的 /start 不算命令, 不触发', async () => {
        // 群里转贴公告正文写着"发送 /start"
        const text = '请发送 /start 开始使用';
        const m = msg({ text, entities: [{ type: 'bot_command', offset: 4, length: 6 }] as any });
        await expectReject(m, createContext(), 'Not mention');
    });
});

describe('点号别名命令', () => {
    it('.生图 在群里被放行(不被当成普通文本拦掉)', async () => {
        const m = msg({ text: '.生图 一只猫' });
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
    });

    it('带前导空白的点号命令也能放行', async () => {
        const m = msg({ text: '  .生图 一只猫' });
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
    });
});

describe('回复本 bot', () => {
    it('回复本 bot 且不是命令 → 直接放行', async () => {
        const m = msg({
            text: '继续',
            reply_to_message: msg({ message_id: 9, from: { id: 42, is_bot: true, first_name: 'bot' } }),
        });
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
    });

    it('回复本 bot 但带其他 bot 的命令 → 仍要拦', async () => {
        const text = '/clear@other_bot';
        const m = msg({
            text,
            entities: [{ type: 'bot_command', offset: 0, length: 16 }] as any,
            reply_to_message: msg({ message_id: 9, from: { id: 42, is_bot: true, first_name: 'bot' } }),
        });
        await expectReject(m, createContext(), 'Ignore command for other bot');
    });
});

describe('私聊不受影响', () => {
    it('私聊消息直接放行(交给后续中间件)', async () => {
        const m = { ...msg({ text: '随便说点什么' }), chat: { id: 111, type: 'private' } } as any;
        await expect(handler.handle(m, createContext())).resolves.toBeNull();
    });
});
