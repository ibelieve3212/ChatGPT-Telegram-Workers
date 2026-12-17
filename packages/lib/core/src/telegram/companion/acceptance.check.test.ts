// 临时验收用例: 全链路(GroupMention -> CommandHandler -> CompanionRouter -> 发送)
// 覆盖 Stage 1/2/3 验收清单里单测没覆盖的集成路径。跑完即删。
import type { WorkerContext } from '#/config';
import type * as Telegram from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { GroupMention } from '../handler/group';
import { ChatHandler, CommandHandler, MessageFilter, OldMessageFilter } from '../handler/handlers';
import { ImageEditHandler } from '../handler/image-edit';
import { StopMessageHandling } from '../handler/types';
import { CompanionRouter } from './index';
import { recentFeed, feedKey } from './feed';

const sent: any[] = [];
let nextId = 5000;
const json = (result: any) => new Response(JSON.stringify({ ok: true, result }), { status: 200, headers: { 'content-type': 'application/json' } });

jest.mock('@chatgpt-telegram-workers/plugins', () => ({
    executeRequest: jest.fn(), formatInput: jest.fn(), interpolate: jest.fn(),
}));
jest.mock('../api', () => ({
    createTelegramBotAPI: () => ({
        getMeWithReturns: async () => ({ result: { username: 'mybot', id: 42 } }),
        getFileWithReturns: async (p: any) => ({ result: { file_path: `photos/${p.file_id}.jpg` } }),
        getChatAdministratorsWithReturns: async () => ({ result: [{ user: { id: 1001, is_bot: false }, status: 'administrator' }] }),
        sendMessage: jest.fn(async (p: any) => {
            sent.push({ kind: 'text', text: p.text });
            return json({ message_id: ++nextId, date: Math.floor(Date.now() / 1000), text: p.text, chat: { id: p.chat_id, type: 'supergroup' } });
        }),
        sendPhoto: jest.fn(async (p: any) => {
            sent.push({ kind: 'photo', caption: p.caption });
            return json({ message_id: ++nextId, date: Math.floor(Date.now() / 1000), photo: [{ file_id: 'generated' }], chat: { id: p.chat_id, type: 'supergroup' } });
        }),
        sendRichMessage: jest.fn(async () => new Response('{}', { status: 404 })),
        editMessageText: jest.fn(async (p: any) => { sent.push({ kind: 'edit', text: p.text }); return json({ message_id: p.message_id, date: Math.floor(Date.now() / 1000), text: p.text }); }),
        sendChatAction: jest.fn(async () => new Response('{}', { status: 200 })),
        deleteMessage: jest.fn(async () => new Response('{}', { status: 200 })),
    }),
}));

const chatRequest = jest.fn(async (params: any) => ({ text: '懂了', responses: [{ role: 'assistant', content: '懂了' }], raw: params }));
const imageRequest = jest.fn(async (prompt: string, _c: any, image: any, onSubmit?: () => void) => {
    onSubmit?.();
    return `generated:${prompt}:${Array.isArray(image) ? image.length : image ? 1 : 0}`;
});
jest.mock('#/agent', () => ({
    ...jest.requireActual('#/agent'),
    loadChatLLM: () => ({ name: 'fake', model: () => 'fake', modelList: async () => [], enable: () => true, request: chatRequest }),
    loadImageGen: () => ({ name: 'fakeimg', model: () => 'fakeimg', modelList: async () => [], enable: () => true, request: imageRequest }),
}));

const store = new Map<string, string>();
(globalThis as any).fetch = jest.fn(async () => new Response(new Blob(['x']), { status: 200 }));

function context(): WorkerContext {
    return {
        USER_CONFIG: {
            SYSTEM_INIT_MESSAGE: 'system', AI_PROVIDER: 'openai', OPENAI_API_BASE: 'https://llm.example.com/v1',
            OPENAI_API_KEY: ['sk-test'], OPENAI_CHAT_MODEL: 'gpt-test',
            IMAGE_API_BASE: 'https://img.example.com/v1', IMAGE_API_KEY: 'sk-img', IMAGE_MODEL: 'img',
        },
        SHARE_CONTEXT: { botToken: '42:token', botId: 42, botName: 'mybot', chatHistoryKey: 'h', chatType: 'supergroup', groupAdminsKey: `admins:${chatId}` },
        requestStartedAt: Date.now(),
    } as unknown as WorkerContext;
}

const CHAIN = [new MessageFilter(), new GroupMention(), new OldMessageFilter(), new CommandHandler(), new CompanionRouter(), new ImageEditHandler(), new ChatHandler()];

async function run(message: any, ctx = context()) {
    for (const handler of CHAIN) {
        try {
            const result = await handler.handle(message as Telegram.Message, ctx);
            if (result) return result;
        } catch (e) {
            if (e instanceof StopMessageHandling) return null;
            throw e;
        }
    }
    return null;
}

let mid = 100;
let chatId = -77;
function group(text: string, extra: any = {}) {
    return { message_id: ++mid, date: Math.floor(Date.now() / 1000), chat: { id: chatId, type: 'supergroup', title: 'g' },
        from: { id: 1001, first_name: '甲', is_bot: false }, text, ...extra };
}
function botPhoto(id: number) {
    return { message_id: id, date: Math.floor(Date.now() / 1000), chat: { id: chatId, type: 'supergroup' },
        from: { id: 42, first_name: 'mybot', is_bot: true }, photo: [{ file_id: 'p1', file_unique_id: 'u1', width: 10, height: 10 }] };
}

beforeEach(() => {
    sent.length = 0;
    store.clear();
    chatRequest.mockClear();
    imageRequest.mockClear();
    chatId = -100 - Math.floor(Math.random() * 100000);
    ENV.DATABASE = {
        get: async (k: string) => store.get(k) ?? null,
        put: async (k: string, v: string) => { store.set(k, v); },
        delete: async (k: string) => { store.delete(k); },
        listKeys: async (p: string) => [...store.keys()].filter(k => k.startsWith(p)),
    } as any;
    Object.assign(ENV, {
        SAFE_MODE: false, I_AM_A_GENEROUS_PERSON: false, GROUP_CHAT_BOT_ENABLE: true, CHAT_GROUP_WHITE_LIST: [String(chatId)],
        GROUP_COMPANION_ENABLE: true, GROUP_COMPANION_CHATS: [String(chatId)], GROUP_COMPANION_ALIASES: ['小助手'],
        IS_POLLING_MODE: true, GROUP_PROACTIVE_ENABLE: false, GROUP_PROACTIVE_DRY_RUN: true,
        GROUP_AUTO_IMAGE_ENABLE: true, GROUP_AUTO_IMAGE_MAX_PER_HOUR: 3, GROUP_AUTO_IMAGE_MAX_PER_DAY: 12,
        GROUP_AUTO_IMAGE_USER_COOLDOWN_SEC: 0, GROUP_AUTO_IMAGE_COOLDOWN_SEC: 0,
        GROUP_TRIGGER_PREFIX: '', IMAGE_EDIT_ON_REPLY: true, GROUP_PROACTIVE_RECENT_LIMIT: 25,
        GROUP_PROACTIVE_WINDOW_MINUTES: 30, GROUP_TOOL_MODE: 'prompt',
    });
});

it('S1: @bot 被点名 -> 群友被动回答, 不发占位, 回写群聊流', async () => {
    await run(group('@mybot 今天周几', { entities: [{ type: 'mention', offset: 0, length: 6 }] }));
    expect(chatRequest).toHaveBeenCalledTimes(1);
    expect(sent).toEqual([{ kind: 'text', text: '懂了' }]);
    const feed = recentFeed(feedKey(42, group('x')));
    expect(feed.some(item => item.self && item.text === '懂了')).toBe(true);
});

it('S1: 命令正文不入流, 普通消息入流', async () => {
    const ctx = context();
    await run(group('.群友状态'), ctx);
    expect(sent.at(-1).text).toContain('主动插话已关闭');
    expect(sent.at(-1).text).not.toContain('proactive');
    expect(chatRequest).not.toHaveBeenCalled();
    expect(recentFeed(feedKey(42, group('x'))).length).toBe(0);
    await run(group('随便聊聊'), context());
    expect(recentFeed(feedKey(42, group('x'))).length).toBe(1);
});

it.each(['再加副墨镜', '再加一副黑色墨镜', '把背景换成蓝色', '去掉右下角的水印', '把右下角的水印去掉', '请把左上角的标志移除吧'])('S2: 明确改图只提交一次并带底图：%s', async (text) => {
    const parent = botPhoto(900);
    store.set(`generated-image:42:${chatId}:900`, '1');
    await run(group(text, { reply_to_message: parent }));
    expect(imageRequest).toHaveBeenCalledTimes(1);
    expect(imageRequest.mock.calls[0][2]).toBeTruthy();
    expect(chatRequest).not.toHaveBeenCalled();
    expect(sent.at(-1).kind).toBe('photo');
});

it.each([
    '别加水印', '把原图发我，别加水印', '把背景保留，别换成蓝色', '把照片发我就行，别加滤镜',
    '把原图发我,请勿加上水印', '把背景保留；别换成蓝色', '把原图发我\n别加滤镜',
    '把背景别换成蓝色', '把右下角的水印别去掉', '请把原图发我就行别加水印',
])('S2: 否定要求不改图、不发图、不预占：%s', async (text) => {
    store.set(`generated-image:42:${chatId}:906`, '1');
    await run(group(text, { reply_to_message: botPhoto(906) }));
    expect(imageRequest).not.toHaveBeenCalled();
    expect(sent.some(item => item.kind === 'photo')).toBe(false);
    expect(store.has(`companion:image-budget:42:${chatId}`)).toBe(false);
});

it('S2: 回复 bot 生成图 "哈哈哈" -> 0 模型调用', async () => {
    const parent = botPhoto(901);
    store.set(`generated-image:42:${chatId}:901`, '1');
    await run(group('哈哈哈', { reply_to_message: parent }));
    expect(imageRequest).not.toHaveBeenCalled();
    expect(chatRequest).not.toHaveBeenCalled();
    expect(sent.length).toBe(0);
});

it('S2: 回复 bot 生成图 "这张用的什么模型?" -> 普通聊天, 不落回旧 ImageEditHandler', async () => {
    const parent = botPhoto(902);
    store.set(`generated-image:42:${chatId}:902`, '1');
    await run(group('这张用的什么模型？', { reply_to_message: parent }));
    expect(imageRequest).not.toHaveBeenCalled();
    expect(chatRequest).toHaveBeenCalledTimes(1);
});

it.each(['加了什么滤镜？', '加了滤镜之后更有感觉了', '修改后的效果真棒！', '加的是哪种滤镜？'])('S2: 回复生成图的提问或评价只聊天：%s', async (text) => {
    store.set(`generated-image:42:${chatId}:905`, '1');
    await run(group(text, { reply_to_message: botPhoto(905) }));
    expect(chatRequest).toHaveBeenCalledTimes(1);
    expect(imageRequest).not.toHaveBeenCalled();
    expect(store.has(`companion:image-budget:42:${chatId}`)).toBe(false);
    expect(sent).toEqual([{ kind: 'text', text: '懂了' }]);
});

it.each(['改一下', '把背景换成', '去掉'])('S2: 修改要求不完整时先追问：%s', async (text) => {
    const parent = botPhoto(903);
    store.set(`generated-image:42:${chatId}:903`, '1');
    await run(group(text, { reply_to_message: parent }));
    expect(imageRequest).not.toHaveBeenCalled();
    expect(sent.at(-1).text).toContain('想怎么改');
});

it('S3: 外号唤醒剥离开头别名后按被动回答', async () => {
    await run(group('小助手 你好'));
    expect(chatRequest).toHaveBeenCalledTimes(1);
    const payload = chatRequest.mock.calls[0][0];
    expect(JSON.stringify(payload)).toContain('你好');
    expect(JSON.stringify(payload)).not.toContain('小助手 你好');
});

it('回归: 未启用群友模式的群仍走旧 ChatHandler', async () => {
    ENV.GROUP_COMPANION_ENABLE = false;
    await run(group('@mybot 随便', { entities: [{ type: 'mention', offset: 0, length: 6 }] }));
    expect(chatRequest).toHaveBeenCalledTimes(1);
    expect(sent.at(-1).text).toBe('懂了');
});

it('回归: 私聊零影响', async () => {
    const msg = { message_id: ++mid, date: Math.floor(Date.now() / 1000), chat: { id: 1001, type: 'private' },
        from: { id: 1001, first_name: '甲' }, text: '你好' };
    await run(msg);
    expect(chatRequest).toHaveBeenCalledTimes(1);
});

it('回归: /img 命令在群友群仍由 ImgCommandHandler 处理', async () => {
    await run(group('/img 一只猫'));
    expect(imageRequest).toHaveBeenCalledTimes(1);
    expect(sent.at(-1).kind).toBe('photo');
});
