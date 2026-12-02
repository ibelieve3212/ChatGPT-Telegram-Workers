import type { WorkerContext } from '#/config';
import type * as Telegram from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { AvCommandHandler, DotAvCommandHandler } from './index';
import { setLtxTable } from './ltx-store';

// 验证 /av 命令的骨架行为(不回真的网络: 数据层整体 mock):
// - 帮助/番号没找到/条件没满足 都走纯文本；
// - 卡片优先用封面图 + HTML 说明, 封面全挂时退化为纯文本卡片；
// - ed2k 段塞不进 1024 字说明时单独发一条；
// - AV_DELETE_COMMAND 默认关闭(不删命令消息), 打开时才删。

const okPhoto = () => new Response(JSON.stringify({ ok: true, result: { message_id: 500 } }), { status: 200 });
const okMessage = () => new Response(JSON.stringify({ ok: true, result: { message_id: 501 } }), { status: 200 });

const mockSendPhoto = jest.fn(async (_params?: any) => okPhoto());
const mockSendMessage = jest.fn(async (_params?: any) => okMessage());
const mockDeleteMessage = jest.fn(async (_params?: any) => new Response(JSON.stringify({ ok: true, result: true }), { status: 200 }));

jest.mock('../../api', () => ({
    createTelegramBotAPI: () => ({
        sendPhoto: mockSendPhoto,
        sendMessage: mockSendMessage,
        deleteMessage: mockDeleteMessage,
        sendRichMessage: jest.fn(async () => new Response('{}', { status: 404 })),
        editMessageText: jest.fn(async () => new Response('{}', { status: 404 })),
    }),
}));

const mockLoadLibrary = jest.fn((): Promise<any> => Promise.resolve(null as any));
const mockFillLuckyPool = jest.fn((library: any) => library);
const mockFetchDetail = jest.fn((_videoId: number) => Promise.resolve({ duration: 130 }));
const mockFetchSynopsis = jest.fn((_code: string) => Promise.resolve<string | null>('中文剧情一句。'));

jest.mock('./data', () => {
    const actual = jest.requireActual('./data');
    return {
        ...actual,
        loadLibrary: (() => mockLoadLibrary()) as any,
        fillLuckyPool: ((library: any) => mockFillLuckyPool(library)) as any,
        fetchDetail: ((videoId: number) => mockFetchDetail(videoId)) as any,
        fetchSynopsis: ((code: string) => mockFetchSynopsis(code)) as any,
    };
});

function makeVideo(partial: Record<string, any> = {}) {
    return {
        videoId: 22,
        code: 'MIAB-317',
        title: '辍学宅男诱惑',
        score: 812,
        rating: 4.6,
        ratingCount: 1203,
        coverUrl: 'https://javranking.cc/video/cover/22.webp',
        releaseDate: '2024-09-17',
        year: 2024,
        scope: 'uncensored',
        tags: ['巨乳'],
        rankingAppearances: [],
        actorLinks: [{ name: '森日向子', gender: 'female' }],
        ...partial,
    };
}

function makeLibrary(videos: any[]) {
    return {
        videos,
        categories: new Map([[1, { id: 1, name: '巨乳' }]]),
        years: [2024],
        luckyIds: new Set(),
        durations: new Map(),
    };
}

function createContext(): WorkerContext {
    return {
        USER_CONFIG: {},
        SHARE_CONTEXT: { botToken: '42:token', botId: 42, chatHistoryKey: 'history:111:42', chatType: 'private' },
    } as unknown as WorkerContext;
}

function commandMessage(text: string, extra: Partial<Telegram.Message> = {}): Telegram.Message {
    return {
        message_id: 100,
        date: 0,
        chat: { id: 111, type: 'private', first_name: 'u' },
        from: { id: 111, is_bot: false, first_name: 'me' },
        text,
        ...extra,
    } as unknown as Telegram.Message;
}

beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    // 用 reset 而不是 clear: 之前用 mockImplementationOnce 排的队列 clear 不会清掉,
    // 没消费完就会漏到下一个用例里(表现为莫名其妙所有封面都发失败)。
    mockSendPhoto.mockReset().mockImplementation(async () => okPhoto());
    mockSendMessage.mockReset().mockImplementation(async () => okMessage());
    mockDeleteMessage.mockClear();
    mockLoadLibrary.mockReset();
    mockFetchDetail.mockReset().mockImplementation((_videoId: number) => Promise.resolve({ duration: 130 }));
    mockFetchSynopsis.mockReset().mockImplementation((_code: string) => Promise.resolve<string | null>('中文剧情一句。'));
    ENV.AV_DELETE_COMMAND = false;
    ENV.AV_SPOILER = true;
    ENV.AV_SYNOPSIS = true;
    // 单元测试不联网: 默认让封面下载失败, 走 URL 兜底; 需要验证上传的分支自己 mock 成功。
    jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('avCommandHandler', () => {
    it('命令名与菜单范围', () => {
        const handler = new AvCommandHandler();
        expect(handler.command).toBe('/av');
        expect(handler.scopes).toEqual(['all_private_chats', 'all_group_chats']);
    });

    it('.av 是 /av 的点号别名, 不进菜单', async () => {
        const alias = new DotAvCommandHandler();
        expect(alias.command).toBe('.av');
        // BotCommand 名字只允许 [a-z0-9_], 点号会被 Telegram 拒掉, 所以不注册 scope
        expect(alias.scopes).toEqual([]);
        // 行为与 /av 完全一致: 帮助直接发文本, 不拉数据
        await alias.handle(commandMessage('.av 帮助'), '帮助', createContext());
        expect(mockLoadLibrary).not.toHaveBeenCalled();
        expect(mockSendMessage.mock.calls[0][0].text).toContain('今天冲哪个');
    });

    it('帮助只发文本, 不拉数据', async () => {
        const resp = await new AvCommandHandler().handle(commandMessage('/av 帮助'), '帮助', createContext());
        expect(resp.status).toBe(200);
        expect(mockLoadLibrary).not.toHaveBeenCalled();
        expect(mockSendMessage.mock.calls[0][0].text).toContain('今天冲哪个');
    });

    it('番号格式正确但片库里没有时提示没找到, 而不是没看懂', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        await new AvCommandHandler().handle(commandMessage('/av FC2-4474892'), 'FC2-4474892', createContext());
        expect(mockSendPhoto).not.toHaveBeenCalled();
        const text = mockSendMessage.mock.calls[0][0].text;
        expect(text).toContain('没找到');
        expect(text).toContain('FC2-4474892');
        expect(text).not.toContain('没看懂');
    });

    it('默认推荐: 封面 + HTML 说明 + 剧透遮挡', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        const params = mockSendPhoto.mock.calls[0][0];
        expect(params.photo).toBe('https://static.javranking.cc/video/cover/22.webp');
        expect(params.parse_mode).toBe('HTML');
        expect(params.has_spoiler).toBe(true);
        expect(params.caption).toContain('MIAB-317');
        expect(params.caption).toContain('⏱ 130 分钟');
        expect(params.caption).toContain('📖 中文剧情一句。');
    });

    it('开剧透时先把封面下载成 Blob 再上传, 不依赖 Telegram 抓 URL', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        const bytes = new Uint8Array([1, 2, 3, 4]);
        (globalThis.fetch as jest.Mock).mockResolvedValueOnce(new Response(bytes, {
            status: 200,
            headers: { 'content-type': 'image/webp' },
        }));
        await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        const params = mockSendPhoto.mock.calls[0][0];
        expect(params.photo).toBeInstanceOf(Blob);
        expect((params.photo as Blob).size).toBe(bytes.length);
        expect(params.has_spoiler).toBe(true);
    });

    it('关掉 AV_SPOILER 时不下载封面, 直接发 URL', async () => {
        ENV.AV_SPOILER = false;
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        const params = mockSendPhoto.mock.calls[0][0];
        expect(globalThis.fetch).not.toHaveBeenCalled();
        expect(params.photo).toBe('https://static.javranking.cc/video/cover/22.webp');
        expect(params.has_spoiler).toBeUndefined();
    });

    it('封面下载失败时仍按 URL 发送, 卡片不能丢', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        const params = mockSendPhoto.mock.calls[0][0];
        expect(params.photo).toBe('https://static.javranking.cc/video/cover/22.webp');
        expect(params.has_spoiler).toBe(true);
    });

    it('关键词后面带 换一个: 换下一部, 不是每次都推同一部', async () => {
        const three = [
            makeVideo({ videoId: 31, code: 'AAA-001', score: 900, actorLinks: [{ name: '相泽南' }] }),
            makeVideo({ videoId: 32, code: 'AAA-002', score: 800, actorLinks: [{ name: '相泽南' }] }),
            makeVideo({ videoId: 33, code: 'AAA-003', score: 700, actorLinks: [{ name: '相泽南' }] }),
        ];
        mockLoadLibrary.mockResolvedValue(makeLibrary(three));

        const codes: string[] = [];
        for (const text of ['/av 相泽南', '/av 相泽南 换一部', '/av 相泽南 换一部', '/av 相泽南 换一部']) {
            mockSendPhoto.mockClear();
            await new AvCommandHandler().handle(commandMessage(text), text.replace('/av', '').trim(), createContext());
            codes.push(mockSendPhoto.mock.calls[0][0].caption.match(/[A-Z]{3}-\d{3}/)![0]);
        }
        // 第一次是战力最高的, 之后每次换下一部; 端到端不能重复
        expect(codes[0]).toBe('AAA-001');
        expect(codes[1]).toBe('AAA-002');
        expect(codes[2]).toBe('AAA-003');
        expect(new Set(codes).size).toBe(3);
    });

    it('命中超过 5 部时不截断: 注记显示真实部数, 换一部能轮到第 6 部', async () => {
        // 真实数据里「相泽南」有 181 部, 以前 findVideos 的 limit=5 会把 176 部静默丢掉
        const many = Array.from({ length: 8 }, (_, i) =>
            makeVideo({
                videoId: 500 + i,
                code: `CCC-00${i + 1}`,
                score: 1000 - i * 10,
                actorLinks: [{ name: '相泽南' }],
            }));
        mockLoadLibrary.mockResolvedValue(makeLibrary(many));

        await new AvCommandHandler().handle(commandMessage('/av 相泽南'), '相泽南', createContext());
        expect(mockSendPhoto.mock.calls[0][0].caption).toContain('匹配到 8 部');

        // 连按 6 次换一部: 第 6 次应该到第 6 部, 证明 5 之后的片子也能被换出来
        const codes: string[] = [];
        for (let i = 0; i < 6; i += 1) {
            mockSendPhoto.mockClear();
            const text = '/av 相泽南 换一部';
            await new AvCommandHandler().handle(commandMessage(text), '相泽南 换一部', createContext());
            codes.push(mockSendPhoto.mock.calls[0][0].caption.match(/CCC-\d{3}/)![0]);
        }
        expect(codes).toEqual(['CCC-002', 'CCC-003', 'CCC-004', 'CCC-005', 'CCC-006', 'CCC-007']);
    });

    it('命中超过上限时注记标明上限, 不谎报精确部数', async () => {
        const many = Array.from({ length: 320 }, (_, i) =>
            makeVideo({
                videoId: 900 + i,
                code: `DDD-${String(i + 1).padStart(3, '0')}`,
                score: 5000 - i,
                actorLinks: [{ name: '相泽南' }],
            }));
        mockLoadLibrary.mockResolvedValue(makeLibrary(many));
        await new AvCommandHandler().handle(commandMessage('/av 相泽南'), '相泽南', createContext());
        expect(mockSendPhoto.mock.calls[0][0].caption).toContain('300+ 部');
    });

    it('只有一部匹配时 换一部 说明换不了, 而不是静默重复', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([
            makeVideo({ videoId: 41, code: 'BBB-001', actorLinks: [{ name: '相泽南' }] }),
        ]));
        await new AvCommandHandler().handle(commandMessage('/av 相泽南'), '相泽南', createContext());
        mockSendPhoto.mockClear();
        await new AvCommandHandler().handle(commandMessage('/av 相泽南 换一部'), '相泽南 换一部', createContext());
        const caption = mockSendPhoto.mock.calls[0][0].caption;
        expect(caption).toContain('BBB-001');
        expect(caption).toContain('只有 1 部');
    });

    it('番号直查时附带条件被忽略, 卡片上说明清楚', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo({ scope: 'censored' })]));
        await new AvCommandHandler().handle(commandMessage('/av MIAB-317 无码'), 'MIAB-317 无码', createContext());
        const caption = mockSendPhoto.mock.calls[0][0].caption;
        // 番号是精确的: 仍然给这部, 但要标出「无码」这个条件没兑现
        expect(caption).toContain('MIAB-317');
        expect(caption).toContain('已忽略「无码」条件');
    });

    it('番号直查走 findVideos', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo(), makeVideo({ videoId: 33, code: 'MIAB-400', score: 100 })]));
        await new AvCommandHandler().handle(commandMessage('/av miab-317'), 'miab-317', createContext());
        expect(mockSendPhoto.mock.calls[0][0].caption).toContain('MIAB-317');
    });

    it('无参数回复含番号的消息时, 直查被回复的番号', async () => {
        const library = makeLibrary([makeVideo(), makeVideo({ videoId: 33, code: 'MIAB-400', score: 100 })]);
        // 默认推荐只会从精选池选；回复取号必须绕过精选池直查 MIAB-400
        library.luckyIds = new Set([22]);
        mockLoadLibrary.mockResolvedValue(library);
        await new AvCommandHandler().handle(
            commandMessage('.av', { reply_to_message: commandMessage('MIAB-400') }),
            '',
            createContext(),
        );
        expect(mockSendPhoto.mock.calls[0][0].caption).toContain('MIAB-400');
    });

    it('手选引文优先于整条被回复消息里的番号', async () => {
        const library = makeLibrary([
            makeVideo(),
            makeVideo({ videoId: 44, code: 'START-672', score: 100 }),
        ]);
        library.luckyIds = new Set([22]);
        mockLoadLibrary.mockResolvedValue(library);
        await new AvCommandHandler().handle(
            commandMessage('.av', {
                reply_to_message: commandMessage('正文里提到 MIAB-317'),
                quote: { text: 'START-672', position: 0, is_manual: true },
            }),
            '',
            createContext(),
        );
        expect(mockSendPhoto.mock.calls[0][0].caption).toContain('START-672');
    });

    it('被回复消息没有番号时仍然走默认推荐', async () => {
        const library = makeLibrary([makeVideo()]);
        library.luckyIds = new Set([22]);
        mockLoadLibrary.mockResolvedValue(library);
        await new AvCommandHandler().handle(
            commandMessage('.av', { reply_to_message: commandMessage('2026-11-25 今天看什么') }),
            '',
            createContext(),
        );
        expect(mockSendPhoto.mock.calls[0][0].caption).toContain('MIAB-317');
    });

    it('封面全挂时退化为纯文本卡片', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        mockSendPhoto.mockImplementationOnce(async () => new Response('{"ok":false}', { status: 400 }));
        mockSendPhoto.mockImplementationOnce(async () => new Response('{"ok":false}', { status: 400 }));
        mockSendPhoto.mockImplementationOnce(async () => new Response('{"ok":false}', { status: 400 }));
        mockSendPhoto.mockImplementationOnce(async () => new Response('{"ok":false}', { status: 400 }));
        mockSendPhoto.mockImplementationOnce(async () => new Response('{"ok":false}', { status: 400 }));
        await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        const text = mockSendMessage.mock.calls[0][0].text;
        expect(text).toContain('MIAB-317');
        expect(text).toContain('<a href=');
    });

    it('剧情抓取抛异常也照发卡片(只是少一行剧情)', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        mockFetchSynopsis.mockImplementationOnce(() => Promise.reject(new Error('CloudflareBlockedError')));
        const resp = await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        expect(resp.status).toBe(200);
        expect(mockSendPhoto).toHaveBeenCalled();
        expect(mockSendPhoto.mock.calls[0][0].caption).not.toContain('📖');
    });

    it('封面请求抛异常(网络层)时换下一张, 不中断发卡', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        mockSendPhoto.mockImplementationOnce(() => Promise.reject(new Error('Telegram API request timeout')));
        const resp = await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        expect(resp.status).toBe(200);
        expect(mockSendPhoto.mock.calls.length).toBeGreaterThan(1);
        expect(mockSendPhoto.mock.calls[1][0].caption).toContain('MIAB-317');
    });

    it('发卡片时网络层直接抛(连 4xx 都没有)也能退到纯文本', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        for (let i = 0; i < 5; i++) {
            mockSendPhoto.mockImplementationOnce(async () => new Response('{"ok":false}', { status: 400 }));
        }
        // HTML 那次请求直接抛(连接被断/超时), 不是返回 400
        mockSendMessage.mockImplementationOnce(() => Promise.reject(new Error('fetch failed')));
        const resp = await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        const last = mockSendMessage.mock.calls[mockSendMessage.mock.calls.length - 1][0];
        expect(last.parse_mode).toBeUndefined();
        expect(last.text).toContain('MIAB-317');
        expect(resp.status).toBe(200);
    });

    it('卡片 HTML 被拒时退到无格式纯文本, 不让消息静默丢掉', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        for (let i = 0; i < 5; i++) {
            mockSendPhoto.mockImplementationOnce(async () => new Response('{"ok":false}', { status: 400 }));
        }
        mockSendMessage.mockImplementationOnce(async () => new Response(
            JSON.stringify({ ok: false, description: 'Bad Request: unsupported start tag "a" at byte offset 12' }),
            { status: 400 },
        ));
        const resp = await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        const last = mockSendMessage.mock.calls[mockSendMessage.mock.calls.length - 1][0];
        expect(last.parse_mode).toBeUndefined();
        expect(last.text).toContain('MIAB-317');
        expect(last.text).not.toContain('<a href=');
        expect(resp.status).toBe(200);
    });

    it('有 ed2k 就跟着卡片发, 塞得下时不额外发消息', async () => {
        // 索引由 AV_LTX_FILE 在启动时载入, 这里直接注入内存表
        setLtxTable({ '1krmv279': ['ed2k://|file|1KRMV-279.mp4|1|AA|/'] });
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo({ code: '1KRMV-279' })]));
        await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        expect(mockSendPhoto.mock.calls[0][0].caption).toContain('📥 LTX 资源');
        // 塞得下 → 跟着说明一起走, 不该再多发一条
        const cardMessages = mockSendMessage.mock.calls.filter(([p]) => p.text?.includes('📥 LTX 资源'));
        expect(cardMessages).toHaveLength(0);
    });

    it('有 ed2k 但说明塞不下: 单独发一条, 一条都不能少', async () => {
        setLtxTable({ '1krmv279': ['ed2k://|file|1KRMV-279.mp4|1|AA|/'] });
        // 超长标题撑爆 1024 说明, 链接必须整条另发
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo({ code: '1KRMV-279', title: '长'.repeat(1200) })]));
        await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        const ltxMessages = mockSendMessage.mock.calls.filter(([p]) => p.text?.includes('📥 LTX 资源'));
        expect(ltxMessages).toHaveLength(1);
        expect(ltxMessages[0][0].text).toContain('ed2k://');
    });

    it('没有索引文件时照常出卡, 只是不带 ed2k 段', async () => {
        setLtxTable(null);
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo({ code: '1KRMV-279' })]));
        const resp = await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        expect(resp.status).toBe(200);
        expect(mockSendPhoto.mock.calls[0][0].caption).not.toContain('ed2k://');
        expect(mockSendMessage.mock.calls.filter(([p]) => p.text?.includes('LTX'))).toHaveLength(0);
    });

    it('找不到时给提示而不是报错', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo({ scope: 'fc2' })]));
        await new AvCommandHandler().handle(commandMessage('/av 无码'), '无码', createContext());
        expect(mockSendMessage.mock.calls[0][0].text).toContain('没找到');
    });

    it('默认不删命令消息(和生图一致)', async () => {
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        expect(mockDeleteMessage).not.toHaveBeenCalled();
    });

    it('打开 AV_DELETE_COMMAND 才删', async () => {
        ENV.AV_DELETE_COMMAND = true;
        mockLoadLibrary.mockResolvedValue(makeLibrary([makeVideo()]));
        await new AvCommandHandler().handle(commandMessage('/av'), '', createContext());
        expect(mockDeleteMessage).toHaveBeenCalledWith({ chat_id: 111, message_id: 100 });
    });
});
