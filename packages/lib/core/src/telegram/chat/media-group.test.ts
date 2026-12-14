import type { WorkerContext } from '#/config';
import type * as Telegram from 'telegram-bot-api-types';
import { loadHistory } from '#/agent';
import { ENV } from '#/config';
import { GroupMention } from '../handler/group';
import { ChatHandler, CommandHandler } from '../handler/handlers';
import { extractUserMessage } from './index';
import {
    clearMediaGroupCachesForTest,
    collectMediaGroup,
    getMediaGroupImageFileIds,
    getMediaGroupMessages,
    MEDIA_GROUP_IMAGE_CACHE_MAX,
    recordMediaGroupImages,
    recordMediaGroupMessage,
} from './media-group';
import { clearReplyThreadCacheForTest, recordChatMessage } from './reply-thread';

// 验证相册(一条消息带多张图)的两类补齐:
// 1. 直接发送相册: Telegram 拆成多条消息送达, 应收齐整组后只触发一次回复, 模型一次看到全部图片;
// 2. 引用相册中某张图: 客户端只能选中一张, 应从相册缓存把整组图片补给模型。

let nextMessageId = 1000;
const mockSendMessage = jest.fn(async (params: any) => new Response(JSON.stringify({
    ok: true,
    result: { message_id: ++nextMessageId, text: params?.text || '' },
}), { status: 200, headers: { 'content-type': 'application/json' } }));

const mockEditMessageText = jest.fn(async (params: any) => new Response(JSON.stringify({
    ok: true,
    result: { message_id: params.message_id, text: params?.text || '' },
}), { status: 200, headers: { 'content-type': 'application/json' } }));

const mockGetFile = jest.fn(async (params: any) => ({
    result: { file_path: `photos/${params.file_id}.jpg` },
}));

jest.mock('@chatgpt-telegram-workers/plugins', () => ({
    executeRequest: jest.fn(),
    formatInput: jest.fn(),
    interpolate: jest.fn(),
}));

jest.mock('../api', () => ({
    createTelegramBotAPI: () => ({
        sendMessage: mockSendMessage,
        editMessageText: mockEditMessageText,
        deleteMessage: jest.fn(async () => new Response('{}', { status: 200 })),
        sendChatAction: jest.fn(async () => new Response('{}', { status: 200 })),
        getFileWithReturns: mockGetFile,
        sendRichMessage: jest.fn(async () => new Response('{}', { status: 404 })),
    }),
}));

function createMockDatabase() {
    const store = new Map<string, string>();
    return {
        get: async (k: string): Promise<string | null> => store.get(k) ?? null,
        put: async (k: string, v: string): Promise<void> => { store.set(k, v); },
        delete: async (k: string): Promise<void> => { store.delete(k); },
        listKeys: async (prefix: string): Promise<string[]> => [...store.keys()].filter(key => key.startsWith(prefix)),
        _store: store,
    };
}

function createContext(): WorkerContext {
    return {
        USER_CONFIG: {
            SYSTEM_INIT_MESSAGE: 'system',
            AI_PROVIDER: 'openai',
            OPENAI_API_BASE: 'https://llm.example.com/v1',
            OPENAI_API_KEY: ['sk-test'],
            OPENAI_CHAT_MODEL: 'gpt-test',
        },
        SHARE_CONTEXT: { botToken: '42:token', botId: 42, chatHistoryKey: 'history:111:42', chatType: 'private' },
        requestStartedAt: Date.now(),
    } as unknown as WorkerContext;
}

// 捕获实际发送的请求体，验证图片和文字的范围。
const llmBodies: any[] = [];
const mockAnswers: string[] = [];
const defaultExtraMessageContext = ENV.EXTRA_MESSAGE_CONTEXT;

beforeEach(() => {
    clearMediaGroupCachesForTest();
    nextMessageId = 1000;
    mockAnswers.length = 0;
    mockSendMessage.mockClear();
    mockEditMessageText.mockClear();
    mockGetFile.mockClear();
    llmBodies.length = 0;
    (ENV as any).DATABASE = createMockDatabase();
    ENV.EXTRA_MESSAGE_CONTEXT = defaultExtraMessageContext;
    ENV.EXTRA_MESSAGE_MEDIA_COMPATIBLE = ['image'];
    ENV.TELEGRAM_API_DOMAIN = 'https://api.telegram.org';
    ENV.TELEGRAM_IMAGE_TRANSFER_MODE = 'base64';
    ENV.TELEGRAM_PHOTO_SIZE_OFFSET = -1;
    ENV.STREAM_MODE = false;
    ENV.DEBUG_MODE = false;
    ENV.DEFAULT_PARSE_MODE = 'HTML';
    ENV.AUTO_TRIM_HISTORY = true;
    ENV.MAX_HISTORY_LENGTH = 20;
    ENV.MAX_TOKEN_LENGTH = -1;
    ENV.SESSION_IDLE_TIMEOUT = 1800;
    ENV.SESSION_IDLE_TIMEOUT_PRIVATE = 0;
    ENV.HISTORY_IMAGE_PLACEHOLDER = null;

    globalThis.fetch = jest.fn(async (input: any, init?: any) => {
        const url = String(typeof input === 'string' ? input : input.url);
        if (url.includes('llm.example.com')) {
            if (init?.body) {
                try {
                    llmBodies.push(JSON.parse(init.body));
                } catch {
                    // 忽略非 JSON 请求体
                }
            }
            return new Response(JSON.stringify({
                choices: [{ message: { content: mockAnswers.shift() ?? '模型回答' }, finish_reason: 'stop' }],
            }), { status: 200, headers: { 'content-type': 'application/json' } });
        }
        return new Response(new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0]), { headers: { 'content-type': 'image/jpeg' } });
    }) as any;
});

function albumPhotoMessage(messageId: number, fileId: string, mediaGroupId: string, caption?: string): Telegram.Message {
    return {
        message_id: messageId,
        date: 123,
        media_group_id: mediaGroupId,
        chat: { id: 111, type: 'private', first_name: 'u' },
        from: { id: 111, is_bot: false, first_name: 'u' },
        ...(caption ? { caption } : {}),
        photo: [{ file_id: fileId, file_unique_id: `u-${fileId}`, width: 320, height: 240 }],
    } as unknown as Telegram.Message;
}

function quoteAlbumMessage(replyFileId: string, mediaGroupId: string | null): Telegram.Message {
    return {
        message_id: 10,
        date: 123,
        text: '看看这些图',
        chat: { id: 111, type: 'private', first_name: 'u' },
        from: { id: 111, is_bot: false, first_name: 'u' },
        reply_to_message: {
            message_id: 2,
            date: 120,
            chat: { id: 111, type: 'private' },
            from: { id: 111, is_bot: false, first_name: 'u' },
            photo: [{ file_id: replyFileId, file_unique_id: 'ru', width: 320, height: 240 }],
            ...(mediaGroupId ? { media_group_id: mediaGroupId } : {}),
        },
    } as unknown as Telegram.Message;
}

function imageParts(params: any): any[] {
    return Array.isArray(params.content) ? params.content.filter((item: any) => item.type === 'image') : [];
}

function textOf(params: any): string {
    if (typeof params.content === 'string') {
        return params.content;
    }
    return Array.isArray(params.content)
        ? params.content.filter((item: any) => item.type === 'text').map((item: any) => item.text).join(' ')
        : '';
}

describe('相册收集(collectMediaGroup)', () => {
    it('同组多条消息在静默期后拿到同一份升序数组', async () => {
        const m1 = albumPhotoMessage(2, 'file_2', 'g1');
        const m2 = albumPhotoMessage(1, 'file_1', 'g1');
        const p1 = collectMediaGroup(m1, 20);
        const p2 = collectMediaGroup(m2, 20);
        const [g1, g2] = await Promise.all([p1, p2]);
        expect(g1).toBe(g2);
        expect(g1.map(m => m.message_id)).toEqual([1, 2]);
    });

    it('重复送达的同一条消息按 message_id 去重', async () => {
        const m1 = albumPhotoMessage(1, 'file_1', 'g2');
        const p1 = collectMediaGroup(m1, 20);
        const p2 = collectMediaGroup(m1, 20);
        const [g1, g2] = await Promise.all([p1, p2]);
        expect(g1.length).toBe(1);
        expect(g2.length).toBe(1);
    });
});

describe('相册缓存(recordMediaGroupImages / getMediaGroupImageFileIds)', () => {
    it('逐条补齐并去重', () => {
        recordMediaGroupImages('g3', ['f1']);
        recordMediaGroupImages('g3', ['f2', 'f1']);
        expect(getMediaGroupImageFileIds('g3')).toEqual(['f1', 'f2']);
    });

    it('未命中返回 null', () => {
        expect(getMediaGroupImageFileIds('missing')).toBeNull();
    });

    it('同名相册按 bot 和 chat 隔离，不回退到其他作用域', () => {
        recordMediaGroupImages('same', ['unscoped']);
        recordMediaGroupImages('same', ['bot42-chat111'], 111, 42);
        recordMediaGroupImages('same', ['bot43-chat111'], 111, 43);
        recordMediaGroupImages('same', ['bot42-chat222'], 222, 42);
        expect(getMediaGroupImageFileIds('same', 111, 42)).toEqual(['bot42-chat111']);
        expect(getMediaGroupImageFileIds('same', 111, 43)).toEqual(['bot43-chat111']);
        expect(getMediaGroupImageFileIds('same', 222, 42)).toEqual(['bot42-chat222']);
        expect(getMediaGroupImageFileIds('same', 333, 42)).toBeNull();
    });

    it('超出容量上限时淘汰最旧条目', () => {
        for (let i = 0; i < MEDIA_GROUP_IMAGE_CACHE_MAX + 5; i++) {
            recordMediaGroupImages(`evict-${i}`, [`f${i}`]);
        }
        expect(getMediaGroupImageFileIds('evict-0')).toBeNull();
        expect(getMediaGroupImageFileIds(`evict-${MEDIA_GROUP_IMAGE_CACHE_MAX + 4}`)).toEqual([`f${MEDIA_GROUP_IMAGE_CACHE_MAX + 4}`]);
    });
});

describe('两块相册缓存必须同步淘汰', () => {
    // 隐患: file_id 缓存和消息缓存容量各自独立, 极端情况下一边还在、
    // 另一边已被淘汰, 出现「有图能发但补不齐 caption」或反之的错配。
    it('淘汰时 file_id 与消息一起消失, 不出现半条记录', () => {
        const chat = -100;
        const bot = 42;
        // 只记 file_id, 不记消息 -> 若两块缓存独立, 消息缓存永远不会满,
        // g0 的 file_id 会被淘汰而"消息"根本不存在; 合并后两者共用一条记录。
        for (let i = 0; i < MEDIA_GROUP_IMAGE_CACHE_MAX + 5; i++) {
            recordMediaGroupImages(`g${i}`, [`file${i}`], chat, bot);
        }
        // 最老的 g0 已淘汰
        expect(getMediaGroupImageFileIds('g0', chat, bot)).toBeNull();
        expect(getMediaGroupMessages('g0', chat, bot)).toEqual([]);
        // 现在给一个仍在容量内的组补消息, 它必须能同时取到 file_id 和消息
        const alive = `g${MEDIA_GROUP_IMAGE_CACHE_MAX}`;
        recordMediaGroupMessage({
            message_id: 1,
            date: 1,
            media_group_id: alive,
            chat: { id: chat, type: 'supergroup' },
            photo: [{ file_id: `file${MEDIA_GROUP_IMAGE_CACHE_MAX}`, file_unique_id: 'u', width: 1, height: 1 }],
        } as any, bot);
        expect(getMediaGroupImageFileIds(alive, chat, bot)).toEqual([`file${MEDIA_GROUP_IMAGE_CACHE_MAX}`]);
        expect(getMediaGroupMessages(alive, chat, bot)).toHaveLength(1);
        // 关键: 后写消息不能让本该淘汰的组复活, 也不能把别的组挤掉
        expect(getMediaGroupImageFileIds('g1', chat, bot)).toBeNull();
    });

    it('只记 file_id 溢出的组, 不会留下「有消息无图」的半条记录', () => {
        const chat = -100;
        const bot = 42;
        // 关键构造: 只往 file_id 缓存里塞, 塞到溢出。若两块缓存独立计数,
        // 消息缓存是空的、永远不淘汰; 之后给被淘汰的组补消息, 就会出现
        // 「getMediaGroupMessages 有值, 但 getMediaGroupImageFileIds 为 null」的半条记录。
        for (let i = 0; i < MEDIA_GROUP_IMAGE_CACHE_MAX + 1; i++) {
            recordMediaGroupImages(`h${i}`, [`hf${i}`], chat, bot);
        }
        const evicted = 'h0';
        expect(getMediaGroupImageFileIds(evicted, chat, bot)).toBeNull();
        // 旧实现: 这里会写入一个独立的 message cache, 于是"消息有、图没有"
        recordMediaGroupMessage({
            message_id: 1,
            date: 1,
            media_group_id: evicted,
            chat: { id: chat, type: 'supergroup' },
            photo: [{ file_id: 'hf0', file_unique_id: 'u', width: 1, height: 1 }],
        } as any, bot);
        // 合并实现: 写入消息会重建整条记录, 图与消息同生共死 -> 两者都有(或都没有)
        const fileIds = getMediaGroupImageFileIds(evicted, chat, bot);
        const messages = getMediaGroupMessages(evicted, chat, bot);
        // 不允许"有消息但没图"这种半条记录
        if (messages.length > 0) {
            expect(fileIds).not.toBeNull();
        }
        if (fileIds !== null) {
            expect(messages.length).toBeGreaterThan(0);
        }
    });

    it('同一组里 file_id 与消息条数一致', () => {
        const chat = -100;
        const bot = 42;
        for (let i = 0; i < 3; i++) {
            recordMediaGroupImages('sync', [`f${i}`], chat, bot);
            recordMediaGroupMessage({
                message_id: i,
                date: 1,
                media_group_id: 'sync',
                chat: { id: chat, type: 'supergroup' },
                photo: [{ file_id: `f${i}`, file_unique_id: `u${i}`, width: 1, height: 1 }],
            } as any, bot);
        }
        expect(getMediaGroupImageFileIds('sync', chat, bot)).toHaveLength(3);
        expect(getMediaGroupMessages('sync', chat, bot)).toHaveLength(3);
    });
});

describe('bot 自己的相册不进人类讨论串', () => {
    it('相册里混了 bot 发的图时, 讨论串只留人类发言', async () => {
        clearReplyThreadCacheForTest();
        ENV.REPLY_THREAD_CONTEXT = true;
        const context = createContext();
        Object.assign(context.SHARE_CONTEXT, { chatHistoryKey: 'history:botmix', chatType: 'private' });
        const chat = { id: 111, type: 'private' } as const;
        const user = { id: 111, is_bot: false, first_name: 'u' };
        const bot = { id: 42, is_bot: true, first_name: '助手' };
        const root = { message_id: 9, date: 1, chat, from: user, text: '看看' } as any;
        const mine = { message_id: 10, date: 2, media_group_id: 'bm', chat, from: user, photo: [{ file_id: 'm1', file_unique_id: 'm1', width: 1, height: 1 }], reply_to_message: root } as any;
        // bot 在同一相册组里发了一张(理论上少见, 但要保证不被补进讨论串)
        const bots = { message_id: 11, date: 3, media_group_id: 'bm', chat, from: bot, photo: [{ file_id: 'b1', file_unique_id: 'b1', width: 1, height: 1 }] } as any;
        recordChatMessage(root);
        recordChatMessage(mine);
        recordChatMessage(bots);
        recordMediaGroupImages('bm', ['m1', 'b1'], chat.id, 42);
        recordMediaGroupMessage(mine, 42);
        recordMediaGroupMessage(bots, 42);

        const { params } = await extractUserMessage({
            message_id: 20,
            date: 4,
            chat,
            from: user,
            text: '这图有问题吗',
            reply_to_message: mine,
        } as any, context);

        const text = textOf(params);
        process.stdout.write(`
[bot混入相册]
${text}
`);
        // bot 那条不应出现在讨论串正文里
        expect(text).not.toContain('助手:');
        // bot 那张图也不能发给模型: 否则模型收到一张没有任何文字对应的图
        const imgs = (params.content as any[]).filter(i => i.type === 'image').map(i => String(i.image).split('/').at(-1));
        expect(imgs).toEqual(['m1.jpg']);
    });
});

describe('quote 与相册补齐的交互', () => {
    it('引用相册中一张的片段文字时, 选中内容不能丢', async () => {
        clearReplyThreadCacheForTest();
        ENV.REPLY_THREAD_CONTEXT = true;
        const context = createContext();
        Object.assign(context.SHARE_CONTEXT, { chatHistoryKey: 'history:q', chatType: 'private' });
        const chat = { id: 111, type: 'private' } as const;
        const user = { id: 111, is_bot: false, first_name: 'u' };
        const root = { message_id: 9, date: 1, chat, from: user, text: '我拍了几张' } as any;
        // 被引用的相册条目带 caption, 用户只选中了其中一段
        const a = { message_id: 10, date: 2, media_group_id: 'qg', chat, from: user, caption: '第一张主板特写，电容有点鼓', photo: [{ file_id: 'q1', file_unique_id: 'q1', width: 1, height: 1 }], reply_to_message: root } as any;
        const b = { message_id: 11, date: 3, media_group_id: 'qg', chat, from: user, photo: [{ file_id: 'q2', file_unique_id: 'q2', width: 1, height: 1 }] } as any;
        recordChatMessage(root);
        recordChatMessage(a);
        recordChatMessage(b);
        recordMediaGroupImages('qg', ['q1', 'q2'], chat.id, 42);
        recordMediaGroupMessage(a, 42);
        recordMediaGroupMessage(b, 42);

        const { params } = await extractUserMessage({
            message_id: 20,
            date: 4,
            chat,
            from: user,
            text: '这是电容鼓包吗',
            reply_to_message: a,
            quote: { text: '电容有点鼓', position: 8, is_manual: true },
        } as any, context);

        const text = textOf(params);
        process.stdout.write(`
[quote+相册]
${text}
`);
        // 用户选中的片段必须出现在讨论串里
        expect(text).toContain('电容有点鼓');
    });
});

describe('混合相册(图片+视频)', () => {
    it('视频成员不塞进讨论串正文, 只保留能展示的内容', async () => {
        clearReplyThreadCacheForTest();
        ENV.REPLY_THREAD_CONTEXT = true;
        const context = createContext();
        Object.assign(context.SHARE_CONTEXT, { chatHistoryKey: 'history:mix', chatType: 'private' });
        const chat = { id: 111, type: 'private' } as const;
        const user = { id: 111, is_bot: false, first_name: 'u' };
        // 真实讨论: 张三先发一句话, 李四引用它发了混合相册
        const root = { message_id: 9, date: 1, chat, from: { id: 111, is_bot: false, first_name: '张三' }, text: '看看这个板子' } as any;
        const img = { message_id: 10, date: 1, media_group_id: 'mix', chat, from: { id: 112, is_bot: false, first_name: '李四' }, photo: [{ file_id: 'pi', file_unique_id: 'pi', width: 1, height: 1 }], reply_to_message: root } as any;
        const vid = { message_id: 11, date: 2, media_group_id: 'mix', chat, from: { id: 112, is_bot: false, first_name: '李四' }, video: { file_id: 'pv', file_unique_id: 'pv', width: 1, height: 1, duration: 1 } } as any;
        recordChatMessage(root);
        recordChatMessage(img);
        recordChatMessage(vid);
        recordMediaGroupImages('mix', ['pi'], chat.id, 42);
        recordMediaGroupMessage(img, 42);
        recordMediaGroupMessage(vid, 42);

        const { params } = await extractUserMessage({
            message_id: 20,
            date: 3,
            chat,
            from: user,
            text: '这是什么',
            reply_to_message: img,
        } as any, context);

        const text = textOf(params);
        process.stdout.write(`
[混合相册]
${text}
`);
        // 视频那条不该以「[不支持的内容]」的形式污染讨论串
        expect(text).not.toContain('[不支持的内容]');
        // 被引用的那张图仍要出现在讨论串里(展示名取自 from.first_name)
        expect(text).toContain('李四: [图片1]');
        expect(text).toContain('张三: 看看这个板子');
        expect(text).toContain('[引用讨论串, 按时间从早到晚]');
    });
});

describe('直接发送相册: 整组图片合并进同一次请求', () => {
    it('extractUserMessage 把整组图片与 caption 合并', async () => {
        const m1 = albumPhotoMessage(1, 'file_1', 'g4', '看看这几张图');
        const m2 = albumPhotoMessage(2, 'file_2', 'g4');
        const m3 = albumPhotoMessage(3, 'file_3', 'g4');
        const { params } = await extractUserMessage(m1, createContext(), [m1, m2, m3]);

        const textPart = (params.content as any[]).find(item => item.type === 'text');
        expect(textPart.text).toContain('看看这几张图');
        expect(imageParts(params).length).toBe(3);
        // 同时记入相册缓存, 供之后引用时补齐
        expect(getMediaGroupImageFileIds('g4', 111, 42)).toEqual(['file_1', 'file_2', 'file_3']);
    });

    it('代表消息没有文字时, 从组内其它消息取 caption', async () => {
        const m1 = albumPhotoMessage(1, 'file_1', 'g5');
        const m2 = albumPhotoMessage(2, 'file_2', 'g5', '组内第二条的文字');
        const { params } = await extractUserMessage(m1, createContext(), [m1, m2]);
        const textPart = (params.content as any[]).find(item => item.type === 'text');
        expect(textPart.text).toContain('组内第二条的文字');
    });

    it('相册只触发一次 LLM 请求(ChatHandler), 模型一次看到全部图片', async () => {
        const context = createContext();
        const m1 = albumPhotoMessage(1, 'file_1', 'g6', '相册提问');
        const m2 = albumPhotoMessage(2, 'file_2', 'g6');
        const handler = new ChatHandler();
        // 模拟轮询端 setImmediate 并发分发两条 update
        const [resp1, resp2] = await Promise.all([
            handler.handle(m1, context),
            handler.handle(m2, context),
        ]);

        // 只有代表消息(第一条)触发回复, 其余消息直接结束
        expect(resp2).toBeNull();
        expect(resp1).not.toBeNull();
        // 只有一次 LLM 请求, 且带上了整组两张图(OpenAI 视觉格式为 image_url)
        expect(llmBodies.length).toBe(1);
        const lastMessage = llmBodies[0].messages[llmBodies[0].messages.length - 1];
        const images = lastMessage.content.filter((item: any) => item.type === 'image_url' || item.type === 'image');
        expect(images.length).toBe(2);
    }, 30000);
});

describe('引用相册: 整组图片补给模型', () => {
    it('缓存命中时带上整组图片(而非只带选中的那张)', async () => {
        recordMediaGroupImages('g7', ['file_1', 'file_2', 'file_3'], 111, 42);
        const message = quoteAlbumMessage('file_2', 'g7');
        const { params } = await extractUserMessage(message, createContext());

        expect(imageParts(params).length).toBe(3);
    });

    it('相册 5 张时引用第一张/最后一张也带全组', async () => {
        // 用户(人)发的相册, bot 收到过整组: 引用哪一张都应该把 5 张一起给模型
        recordMediaGroupImages('five', ['f1', 'f2', 'f3', 'f4', 'f5'], 111, 42);
        for (const [position, fileId] of [[0, 'f1'], [4, 'f5']] as Array<[number, string]>) {
            const message = quoteAlbumMessage(fileId, 'five');
            const result = await extractUserMessage(message, createContext());
            expect(`${position}:${imageParts(result.params).length}`).toBe(`${position}:5`);
            expect(result.albumIncomplete).toBe(false);
        }
    });

    it('缓存未命中(bot 重启后引用旧相册)退化为只带选中的那张', async () => {
        const message = quoteAlbumMessage('file_2', 'g8');
        const { params } = await extractUserMessage(message, createContext());

        expect(imageParts(params).length).toBe(1);
        expect(String(imageParts(params)[0].image)).toContain('file_2');
    });

    it('整组没收到(如相册由其他 bot 发)时明确告知模型只拿到一张', async () => {
        const message = quoteAlbumMessage('other_bot_img', 'foreign');
        const result = await extractUserMessage(message, createContext());

        expect(imageParts(result.params).length).toBe(1);
        // media_group_id 意味着这组至少 2 张, 只拿到 1 张必须说出来, 不能静默假装是全部
        expect(result.albumIncomplete).toBe(true);
        expect(textOf(result.params)).toContain('只收到');
    });

    it('只收到整组中的一张也算不完整', async () => {
        recordMediaGroupImages('partial', ['file_1'], 111, 42);
        const message = quoteAlbumMessage('file_1', 'partial');
        const result = await extractUserMessage(message, createContext());

        expect(result.albumIncomplete).toBe(true);
    });

    it('整组收到时不加提示', async () => {
        recordMediaGroupImages('full', ['file_1', 'file_2', 'file_3'], 111, 42);
        const message = quoteAlbumMessage('file_2', 'full');
        const result = await extractUserMessage(message, createContext());

        expect(result.albumIncomplete).toBe(false);
        expect(textOf(result.params)).not.toContain('只收到');
    });

    it('被引用消息不属于相册时保持原行为(单张)', async () => {
        const message = quoteAlbumMessage('file_9', null);
        const { params } = await extractUserMessage(message, createContext());

        expect(imageParts(params).length).toBe(1);
    });
});

describe('群聊引用与机器人会话历史分离', () => {
    const historyKey = 'history:-100:42';
    const oldHistory = [
        {
            role: 'user',
            content: [
                { type: 'text', text: '上一个话题的提问' },
                { type: 'image', image: 'https://api.telegram.org/file/bot42:token/photos/old-1.jpg' },
                { type: 'image', image: 'https://api.telegram.org/file/bot42:token/photos/old-2.jpg' },
            ],
        },
        { role: 'assistant', content: '上一个话题的回答' },
    ];
    const chat = { id: -100, type: 'supergroup', title: '测试群' } as const;
    const user = { id: 111, is_bot: false, first_name: '用户' };
    const bot = { id: 42, is_bot: true, first_name: '助手' };
    const handler = new ChatHandler();
    let context: WorkerContext;

    function groupMessage(id: number, fields: Partial<Telegram.Message> = {}): Telegram.Message {
        return { message_id: id, date: 123, chat, from: user, ...fields };
    }

    function photo(fileId: string): Telegram.PhotoSize[] {
        return [{ file_id: fileId, file_unique_id: `u-${fileId}`, width: 320, height: 240 }];
    }

    beforeEach(async () => {
        clearReplyThreadCacheForTest();
        ENV.REPLY_THREAD_CONTEXT = true;
        ENV.GROUP_TRIGGER_PREFIX = '.小助手';
        ENV.SYSTEM_PROMPT_MODE = 'system';
        ENV.TELEGRAM_IMAGE_TRANSFER_MODE = 'url';
        context = createContext();
        Object.assign(context.SHARE_CONTEXT, { chatHistoryKey: historyKey, chatType: chat.type, botName: 'test_bot' });
        await ENV.DATABASE.put(historyKey, JSON.stringify(oldHistory));
        await ENV.DATABASE.put(`last_active:${historyKey}`, String(Math.floor(Date.now() / 1000)));
    });

    async function ask(message: Telegram.Message): Promise<Telegram.Message> {
        await expect(new GroupMention().handle(message, context)).resolves.toBeNull();
        const response = await handler.handle(message, context);
        const { result } = await response!.json() as Telegram.ResponseWithMessage;
        return groupMessage(result.message_id, { from: bot, text: result.text });
    }

    it('回复单张图只发被引用的图和本轮问题，追问也不回放旧图', async () => {
        const referenced = groupMessage(20, { photo: [...photo('small'), ...photo('selected')] });
        const answer = await ask(groupMessage(21, { text: '.小助手 这张图里有什么？', reply_to_message: referenced }));

        const current = {
            role: 'user',
            content: [
                { type: 'text', text: '这张图里有什么？' },
                { type: 'image_url', image_url: { url: 'https://api.telegram.org/file/bot42:token/photos/selected.jpg' } },
            ],
        };
        expect(llmBodies).toHaveLength(1);
        expect(llmBodies[0].messages).toEqual([{ role: 'system', content: 'system' }, current]);
        expect(mockGetFile.mock.calls.map(([params]) => params.file_id)).toEqual(['selected']);

        const storedHistory = await loadHistory(historyKey, context.SHARE_CONTEXT.chatType);
        expect(storedHistory.slice(0, oldHistory.length)).toEqual(oldHistory);
        expect(storedHistory.slice(oldHistory.length)).toEqual([
            expect.objectContaining({
                role: 'user',
                content: [
                    current.content[0],
                    { type: 'image', image: 'https://api.telegram.org/file/bot42:token/photos/selected.jpg' },
                ],
            }),
            { role: 'assistant', content: '模型回答' },
        ]);

        await ask(groupMessage(23, { text: '再详细一点', reply_to_message: answer }));
        expect(llmBodies).toHaveLength(2);
        expect(llmBodies[1].messages).toEqual([
            { role: 'system', content: 'system' },
            current,
            { role: 'assistant', content: '模型回答' },
            { role: 'user', content: '再详细一点' },
        ]);
    });

    it('同一会话不清历史，引用 CAD 回答时只沿 CAD 分支续聊', async () => {
        const cadText = 'Linux 可用 CAD 替代品。\nAutoCAD 原生体验有差距。';
        mockAnswers.push('sing-box 和 Mihomo 各有优缺点。', cadText, '另一个话题的回答', '解释 CAD 的兼容性');
        await ask(groupMessage(10, { text: '.小助手 sing-box 和 Mihomo 的区别？' }));
        const root = groupMessage(20, { text: 'Linux 有 CAD 和 Office 吗？' });
        const cadQuestion = groupMessage(21, { text: '主要想了解 AutoCAD 和 SolidWorks', reply_to_message: root });
        recordChatMessage(root);
        recordChatMessage(cadQuestion);
        const cadAnswer = await ask(groupMessage(22, {
            text: '.小助手',
            reply_to_message: { ...cadQuestion, reply_to_message: undefined },
        }));
        const cadTurn = [llmBodies[1].messages[1], { role: 'assistant', content: cadText }];
        expect(llmBodies[1].messages).toHaveLength(2);
        expect(cadTurn[0].content).toContain(root.text);
        expect(cadTurn[0].content).toContain(cadQuestion.text);

        await ask(groupMessage(30, { text: '.小助手 换个话题，推荐一台显示器' }));
        // 没有引用仍按会话历史续聊；测试不靠 /new、闲时重置或清掉旧问答来过关。
        expect(llmBodies[2].messages).toContainEqual({ role: 'assistant', content: 'sing-box 和 Mihomo 各有优缺点。' });
        const quote = 'AutoCAD 原生体验有差距。';
        const followup = await ask(groupMessage(31, {
            text: '🤔',
            quote: { text: quote, position: cadText.indexOf(quote), is_manual: true },
            reply_to_message: cadAnswer,
        }));
        const followupText = { role: 'user', content: `🤔\n\n[引用原文]\n${quote}` };
        expect(llmBodies[3].messages).toEqual([{ role: 'system', content: 'system' }, ...cadTurn, followupText]);
        // 另一个回复分支不能插进这条链。
        await ask(groupMessage(32, { text: 'Office 呢？', reply_to_message: cadAnswer }));
        await ask(groupMessage(33, { text: '再举个例子', reply_to_message: followup }));
        expect(llmBodies[5].messages).toEqual([
            { role: 'system', content: 'system' },
            ...cadTurn,
            followupText,
            { role: 'assistant', content: '解释 CAD 的兼容性' },
            { role: 'user', content: '再举个例子' },
        ]);
        expect(await loadHistory(historyKey, context.SHARE_CONTEXT.chatType)).toContainEqual({
            role: 'assistant',
            content: 'sing-box 和 Mihomo 各有优缺点。',
        });
    });

    it('引用上一条回复追问，能接上那一轮而不是只剩被引用的那段文字', async () => {
        mockAnswers.push('既然你用的是 Meta 内核（Mihomo），那自动换节点大概率是代理组策略导致的。', 'url-test 策略导致节点跳动。');
        const first = await ask(groupMessage(10, { text: '.小助手 67 meta内核' }));
        // 真实操作: 引用 bot 的上一条回复, 只回一个「2」(选择题的选项)
        await ask(groupMessage(11, { text: '2', reply_to_message: first }));

        const messages = llmBodies[1].messages as any[];
        const allText: string = messages.map((m: any) => typeof m.content === 'string' ? m.content : JSON.stringify(m.content)).join('\n');
        expect(allText).toContain('Meta 内核');
        expect(messages.some((m: any) => m.role === 'assistant')).toBe(true);
        expect(messages.at(-1)).toMatchObject({ role: 'user' });
    });

    it('找不到旧版回复对应的历史时，只用 Telegram 的原文', async () => {
        const oldReply = groupMessage(20, { from: bot, text: '这里是 Telegram 还看得到的旧回复' });
        await ask(groupMessage(21, { text: '这句是什么意思？', reply_to_message: oldReply }));
        expect(llmBodies[0].messages).toEqual([
            { role: 'system', content: 'system' },
            { role: 'user', content: `这句是什么意思？\n\n[回复的机器人消息]\n${oldReply.text}` },
        ]);
    });

    it('/chat 带选中引文时，不用未选中的整条回答兜底', async () => {
        ENV.EXTRA_MESSAGE_CONTEXT = false;
        const quote = '用户选中的段落';
        const oldReply = groupMessage(20, { from: bot, text: `未选中的段落\n${quote}` });
        const message = groupMessage(21, {
            text: '/chat 这句呢？',
            reply_to_message: oldReply,
            quote: { text: quote, position: oldReply.text!.indexOf(quote), is_manual: true },
        });
        await new CommandHandler().handle(message, context);
        expect(llmBodies[0].messages).toEqual([
            { role: 'system', content: 'system' },
            { role: 'user', content: `这句呢？\n\n[引用原文]\n${quote}` },
        ]);
    });

    it('已裁剪的问答只用 Telegram 的回复原文，不借用最近一轮', async () => {
        ENV.MAX_HISTORY_LENGTH = 2;
        mockAnswers.push('已裁剪的答复', '最近一轮的答复');
        const oldReply = await ask(groupMessage(20, { text: '.小助手 旧问题' }));
        await ask(groupMessage(21, { text: '.小助手 新问题' }));
        await ask(groupMessage(22, { text: '详细解释', reply_to_message: oldReply }));
        expect(llmBodies[2].messages).toEqual([
            { role: 'system', content: 'system' },
            { role: 'user', content: '详细解释\n\n[回复的机器人消息]\n已裁剪的答复' },
        ]);
    });

    it('回复被拆出来的代码块时，仍定位到原来那轮问答', async () => {
        const answerText = '示例正文\n\n```sh\necho hello\n```';
        mockAnswers.push(answerText);
        await ask(groupMessage(20, { text: '.小助手 给个示例' }));
        const codeCall = mockSendMessage.mock.calls.findIndex(([params]) => params.text.includes('<pre>'));
        expect(codeCall).toBeGreaterThanOrEqual(0);
        const { result } = await (await mockSendMessage.mock.results[codeCall].value).clone().json() as Telegram.ResponseWithMessage;
        expect(result.text).toContain('echo hello');
        await ask(groupMessage(21, {
            text: '这段能怎么改？',
            reply_to_message: groupMessage(result.message_id, { from: bot, text: 'echo hello' }),
        }));
        expect(llmBodies[1].messages).toEqual([
            { role: 'system', content: 'system' },
            { role: 'user', content: '给个示例' },
            { role: 'assistant', content: answerText },
            { role: 'user', content: '这段能怎么改？' },
        ]);
    });

    it('回复相册时仍能带上同组图片，不带会话历史的图片', async () => {
        recordMediaGroupImages('quoted-album', ['album-1', 'album-2'], -100, 42);
        const referenced = groupMessage(20, { media_group_id: 'quoted-album', photo: photo('album-2') });
        await handler.handle(groupMessage(21, { text: '比较这几张图', reply_to_message: referenced }), context);

        expect(llmBodies).toHaveLength(1);
        expect(llmBodies[0].messages).toEqual([
            { role: 'system', content: 'system' },
            {
                role: 'user',
                content: [
                    { type: 'text', text: '比较这几张图' },
                    ...['album-2', 'album-1'].map(id => ({
                        type: 'image_url',
                        image_url: { url: `https://api.telegram.org/file/bot42:token/photos/${id}.jpg` },
                    })),
                ],
            },
        ]);
    });

    it('回复群友的讨论并用 /chat 提问，只带实际回复链，不带会话历史或群里其他消息', async () => {
        ENV.EXTRA_MESSAGE_CONTEXT = false;
        const root = groupMessage(10, { text: '这台机器无法开机' });
        const referenced = groupMessage(11, { text: '电源指示灯不亮', reply_to_message: root });
        recordChatMessage(root);
        recordChatMessage(referenced);
        recordChatMessage(groupMessage(12, { text: '无关的群消息', photo: photo('unrelated') }));
        const question = groupMessage(13, {
            text: '/chat 总结这个故障',
            entities: [{ type: 'bot_command', offset: 0, length: 5 }],
            reply_to_message: { ...referenced, reply_to_message: undefined },
        });
        await expect(new GroupMention().handle(question, context)).resolves.toBeNull();
        await new CommandHandler().handle(question, context);

        expect(llmBodies).toHaveLength(1);
        expect(llmBodies[0].messages).toEqual([
            { role: 'system', content: 'system' },
            {
                role: 'user',
                content: '总结这个故障\n[引用讨论串, 按时间从早到晚]\n用户: 这台机器无法开机\n用户: 电源指示灯不亮',
            },
        ]);
        expect(mockGetFile).not.toHaveBeenCalled();
    });

    it('引用相册里的某一张提问时，讨论串按条展开、图片整组补上', async () => {
        const a1 = groupMessage(10, { media_group_id: 'albumA', photo: photo('img1'), caption: '这是三张主板照片' });
        const a2 = groupMessage(11, { media_group_id: 'albumA', photo: photo('img2') });
        const a3 = groupMessage(12, { media_group_id: 'albumA', photo: photo('img3') });
        // 走真实入口: 相册整组到达时, extractUserMessage 同时记下 file_id 和整条消息
        await extractUserMessage(a1, context, [a1, a2, a3]);
        for (const item of [a1, a2, a3]) {
            recordChatMessage(item);
        }
        const followUp = groupMessage(13, { text: '这板子怎么修', reply_to_message: a3 });
        recordChatMessage(followUp);

        await ask(groupMessage(14, { text: '.小助手 看图给点建议', reply_to_message: followUp }));

        const prompt = llmBodies[0].messages.at(-1);
        const parts: any[] = Array.isArray(prompt.content) ? prompt.content : [{ type: 'text', text: prompt.content }];
        const text = parts.filter(part => part.type === 'text').map(part => part.text).join('');
        const images = parts.filter(part => part.type === 'image_url').map(part => part.image_url.url);

        // 缺口①: 相册各条互不回复, 但同属一个 media_group, 应整组进讨论串。
        // 缺口②: 每行带上图片编号, 与 image_url 的顺序对得上。
        expect(text).toContain('这是三张主板照片');
        expect(text).toContain('[图片1]');
        expect(text).toContain('[图片2]');
        expect(text).toContain('[图片3]');
        // 图片按「被直接引用的那张优先」排序, 编号就是这个顺序, 与文本里的 [图片N] 对应
        expect(images.map(url => url.split('/').at(-1))).toEqual(['img3.jpg', 'img1.jpg', 'img2.jpg']);
        // 逐行核对: 每行的编号必须指向它自己那张图
        expect(text).toBe([
            '看图给点建议',
            '[引用讨论串, 按时间从早到晚]',
            '用户: 这是三张主板照片 [图片2]',
            '用户: [图片3]',
            '用户: [图片1]',
            '用户: 这板子怎么修',
        ].join('\n'));
    });

    it('本轮自己带图又引用带图讨论时, [图片N] 的编号必须对上 image_url 的真实下标', async () => {
        // 本轮消息自己带一张图 -> 它占 imageFileIds[0]
        // 引用链里带两张图 -> 附录时排到 [1]、[2]
        const root = groupMessage(10, { photo: photo('thread-img-1') });
        const mid = groupMessage(11, { text: '这张图有问题', reply_to_message: root });
        const tail = groupMessage(12, { photo: photo('thread-img-2'), reply_to_message: mid });
        for (const m of [root, mid, tail]) {
            recordChatMessage(m);
        }
        await ask(groupMessage(13, {
            text: '.小助手 对比一下',
            photo: photo('own-img'),
            reply_to_message: tail,
        }));

        const prompt = llmBodies[0].messages.at(-1);
        const parts: any[] = Array.isArray(prompt.content) ? prompt.content : [{ type: 'text', text: prompt.content }];
        const text = parts.filter(p => p.type === 'text').map(p => p.text).join('');
        // 走到 LLM 请求体时图片段是 { type: 'image_url', image_url: { url } }
        const images = parts.filter(p => p.type === 'image_url').map(p => p.image_url.url as string);
        const names = images.map(url => url.split('/').at(-1));

        // [图片N] 里的 N 是 1-based: [图片1] 就是 image_url 数组的第一张。
        // 本轮自己的图占第 1 位, 讨论串里的两张排在后面。
        expect(names).toEqual(['own-img.jpg', 'thread-img-2.jpg', 'thread-img-1.jpg']);
        expect(text).toContain('用户: [图片2]');
        expect(text).toContain('用户: [图片3]');
        // 逐条核对: 文本里每个 [图片N] 都指向真实存在的那一张
        for (const match of text.matchAll(/\[图片(\d+)\]/g)) {
            expect(names[Number(match[1]) - 1]).toBeDefined();
        }
    });

    it('引用群友讨论中选中的一段，保留上游发言但不替换成整条原文', async () => {
        const root = groupMessage(10, { text: '电脑开不了机' });
        const quote = '电源指示灯不亮';
        const referenced = groupMessage(11, { text: `${quote}，显示器是新的`, reply_to_message: root });
        await ask(groupMessage(12, {
            text: '.小助手 这说明什么？',
            reply_to_message: referenced,
            quote: { text: quote, position: 0, is_manual: true },
        }));
        expect(llmBodies[0].messages).toEqual([
            { role: 'system', content: 'system' },
            {
                role: 'user',
                content: `这说明什么？\n[引用讨论串, 按时间从早到晚]\n用户: ${root.text}\n用户（引用原文）: ${quote}`,
            },
        ]);
    });

    it('被引用图片取不到时，不回退到历史图片或旧回答', async () => {
        mockGetFile.mockRejectedValueOnce(new Error('getFile 失败'));
        const referenced = groupMessage(20, { photo: photo('unavailable') });
        await handler.handle(groupMessage(21, { text: '请看这张图', reply_to_message: referenced }), context);

        expect(llmBodies).toHaveLength(1);
        expect(llmBodies[0].messages).toEqual([
            { role: 'system', content: 'system' },
            { role: 'user', content: '请看这张图' },
        ]);
        expect(mockEditMessageText.mock.calls.at(-1)?.[0].text).toContain('未能从 Telegram 取到');
    });

    function pauseNextModelRequest() {
        let reached!: () => void;
        let release!: () => void;
        const started = new Promise<void>((resolve) => {
            reached = resolve;
        });
        const wait = new Promise<void>((resolve) => {
            release = resolve;
        });
        const fetchMock = jest.mocked(globalThis.fetch);
        const fetchImpl = fetchMock.getMockImplementation()!;
        fetchMock.mockImplementationOnce(async (...args) => {
            const result = await fetchImpl(...args);
            reached();
            await wait;
            return result;
        });
        return { started, release };
    }

    it('两条问答并发且倒序完成时，历史和两个回复链接都保留', async () => {
        mockAnswers.push('第一轮的答复', '第二轮的答复');
        const gate = pauseNextModelRequest();
        const first = ask(groupMessage(20, { text: '.小助手 第一个问题' }));
        await gate.started;
        const secondAnswer = await ask(groupMessage(21, { text: '.小助手 第二个问题' }));
        gate.release();
        const firstAnswer = await first;

        await ask(groupMessage(22, { text: '.小助手 继续聊' }));
        expect(llmBodies[2].messages.slice(-5)).toEqual([
            { role: 'user', content: '第一个问题' },
            { role: 'assistant', content: '第一轮的答复' },
            { role: 'user', content: '第二个问题' },
            { role: 'assistant', content: '第二轮的答复' },
            { role: 'user', content: '继续聊' },
        ]);
        for (const [id, answer, prompt, response] of [
            [23, firstAnswer, '第一个问题', '第一轮的答复'],
            [24, secondAnswer, '第二个问题', '第二轮的答复'],
        ] as const) {
            await ask(groupMessage(id, { text: '展开说说', reply_to_message: answer }));
            expect(llmBodies.at(-1).messages).toEqual([
                { role: 'system', content: 'system' },
                { role: 'user', content: prompt },
                { role: 'assistant', content: response },
                { role: 'user', content: '展开说说' },
            ]);
        }
    });

    it('/new 之后旧请求迟到也不会恢复旧历史或覆盖新问答', async () => {
        mockAnswers.push('旧请求迟到的答复', '新会话的答复');
        const gate = pauseNextModelRequest();
        const pending = ask(groupMessage(20, { text: '.小助手 重置前的提问' }));
        await gate.started;
        await new CommandHandler().handle(groupMessage(21, { text: '/new' }), context);
        await ask(groupMessage(22, { text: '.小助手 重置后的提问' }));
        gate.release();
        await pending;

        await ask(groupMessage(23, { text: '.小助手 继续聊' }));
        expect(llmBodies.at(-1).messages).toEqual([
            { role: 'system', content: 'system' },
            { role: 'user', content: '重置后的提问' },
            { role: 'assistant', content: '新会话的答复' },
            { role: 'user', content: '继续聊' },
        ]);
    });

    it('/clear all 没有回复索引时也能重置，不让在途问答复活历史', async () => {
        ENV.ADMIN_USER_IDS = [String(user.id)];
        ENV.CLEAR_ALSO_RESETS_HISTORY = true;
        mockAnswers.push('屏幕清理前的答复');
        const gate = pauseNextModelRequest();
        const pending = ask(groupMessage(20, { text: '.小助手 清理前的问题' }));
        await gate.started;
        expect(await ENV.DATABASE.get(`bot_reply_group:${historyKey}`)).toBeNull();
        const response = await new CommandHandler().handle(groupMessage(21, { text: '/clear all' }), context);
        expect(response?.ok).toBe(true);
        expect(mockSendMessage).toHaveBeenCalledTimes(1); // 只有原问题的占位，清理成功不额外发消息
        gate.release();
        await pending;

        await ask(groupMessage(22, { text: '.小助手 新话题' }));
        expect(llmBodies.at(-1).messages).toEqual([
            { role: 'system', content: 'system' },
            { role: 'user', content: '新话题' },
        ]);
    });

    it('/new 清除历史和问答链接，仍可引用聊天里看得见的旧答复', async () => {
        mockAnswers.push('重置前的答复');
        const oldReply = await ask(groupMessage(19, { text: '.小助手 重置前的问题' }));
        const response = await new CommandHandler().handle(groupMessage(20, { text: '/new' }), context);
        expect(response?.ok).toBe(true);
        expect(await ENV.DATABASE.get(historyKey)).toBeNull();

        await ask(groupMessage(21, { text: '.小助手 换一个话题' }));
        await ask(groupMessage(22, { text: '解释这段', reply_to_message: oldReply }));
        expect(llmBodies.map(body => body.messages).slice(1)).toEqual([
            [
                { role: 'system', content: 'system' },
                { role: 'user', content: '换一个话题' },
            ],
            [
                { role: 'system', content: 'system' },
                { role: 'user', content: '解释这段\n\n[回复的机器人消息]\n重置前的答复' },
            ],
        ]);
    });
});

// 纯图片不是生图素材: 私聊没有群触发门槛, 无字图片/相册直接走识图回复;
// 群聊未触发时由 GroupMention 静默, 一旦回复 bot / @bot / 带触发前缀也走识图。
// .生图 只使用命令自带或直接回复的图, 不从会话里取最近发的图。
describe('无文字的图片消息也按普通识图回复', () => {
    it('私聊相册完全没有文字 → 收齐整组一次识图请求', async () => {
        const context = createContext();
        const m1 = albumPhotoMessage(1, 'file_1', 'g9');
        const m2 = albumPhotoMessage(2, 'file_2', 'g9');
        const handler = new ChatHandler();
        const [r1, r2] = await Promise.all([
            handler.handle(m1, context),
            handler.handle(m2, context),
        ]);

        expect(r1).not.toBeNull();
        expect(r2).toBeNull();
        expect(llmBodies.length).toBe(1);
        const last = llmBodies[0].messages.at(-1);
        expect(last.content.filter((item: any) => item.type === 'image_url')).toHaveLength(2);
    }, 30000);

    it('私聊单张图片没有文字 → 识图回复一次', async () => {
        const context = createContext();
        const message = {
            message_id: 5,
            date: 123,
            chat: { id: 111, type: 'private', first_name: 'u' },
            from: { id: 111, is_bot: false, first_name: 'u' },
            photo: [{ file_id: 'file_single', file_unique_id: 'u-single', width: 320, height: 240 }],
        } as unknown as Telegram.Message;

        const resp = await new ChatHandler().handle(message, context);

        expect(resp).not.toBeNull();
        expect(llmBodies.length).toBe(1);
        const last = llmBodies[0].messages.at(-1);
        expect(last.content.filter((item: any) => item.type === 'image_url')).toHaveLength(1);
    });

    it('图片带文字时照常触发一次回复', async () => {
        const context = createContext();
        const message = {
            message_id: 6,
            date: 123,
            chat: { id: 111, type: 'private', first_name: 'u' },
            from: { id: 111, is_bot: false, first_name: 'u' },
            caption: '这张图里是什么',
            photo: [{ file_id: 'file_caption', file_unique_id: 'u-c', width: 320, height: 240 }],
        } as unknown as Telegram.Message;

        const resp = await new ChatHandler().handle(message, context);

        expect(resp).not.toBeNull();
        expect(llmBodies.length).toBe(1);
    }, 30000);
});

describe('相册里有命令时不进聊天通道', () => {
    it('caption 里写 .生图 的相册 → 整组都不触发聊天', async () => {
        const context = createContext();
        const m1 = albumPhotoMessage(1, 'file_1', 'g10', '.生图 把这两张图合并');
        const m2 = albumPhotoMessage(2, 'file_2', 'g10');
        const handler = new ChatHandler();
        const [r1, r2] = await Promise.all([
            handler.handle(m1, context),
            handler.handle(m2, context),
        ]);

        expect(r1).toBeNull();
        expect(r2).toBeNull();
        expect(llmBodies.length).toBe(0);
    }, 30000);
});

// 群里回复 bot 的消息再补几张图(相册、不写字)属于正常对话, 不能按"无文字=素材"静默掉:
// GroupMention 对"回复 bot 的消息"放行, ChatHandler 应把整组图片一起发给模型。
describe('群聊回复 bot 时发相册', () => {
    it('放行并整组发给模型', async () => {
        const context = createContext();
        const botMessage = {
            message_id: 40,
            date: 120,
            chat: { id: -100, type: 'supergroup' },
            from: { id: 42, is_bot: true, first_name: 'bot' },
            text: 'bot 的上一句话',
        } as unknown as Telegram.Message;
        const album = (messageId: number, fileId: string): Telegram.Message => ({
            message_id: messageId,
            date: 121,
            media_group_id: 'g-reply',
            chat: { id: -100, type: 'supergroup' },
            from: { id: 111, is_bot: false, first_name: 'u' },
            reply_to_message: botMessage,
            photo: [{ file_id: fileId, file_unique_id: `u-${fileId}`, width: 320, height: 240 }],
        } as unknown as Telegram.Message);

        const m1 = album(41, 'file_r1');
        const m2 = album(42, 'file_r2');

        // GroupMention: 回复 bot 的消息 → 放行
        await expect(new GroupMention().handle(m1, context)).resolves.toBeNull();

        const handler = new ChatHandler();
        const [r1, r2] = await Promise.all([
            handler.handle(m1, context),
            handler.handle(m2, context),
        ]);

        expect(r2).toBeNull();
        expect(r1).not.toBeNull();
        expect(llmBodies.length).toBe(1);
        const lastMessage = llmBodies[0].messages[llmBodies[0].messages.length - 1];
        const images = lastMessage.content.filter((item: any) => item.type === 'image_url' || item.type === 'image');
        expect(images.length).toBe(2);
    }, 30000);
});
