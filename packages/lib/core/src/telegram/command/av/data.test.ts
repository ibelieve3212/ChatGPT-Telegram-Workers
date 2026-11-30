import { ENV } from '#/config';
import { fillLuckyPool, loadLibrary } from './data';
import { chooseVideo, parseArgs } from './pick';

// 站点 2026-11 起把 filter-index.json / search-index.json 改成列式数组:
//   {"schemaVersion":2,"cols":["id","code",...],"videos":[[3,"IPX-811",...], ...]}
// 旧代码按对象读 raw.coverUrl, 会把每一条都当"没有封面"丢掉 -> 片库 0 部 -> 无参数 /av 报"没找到"。
// 这里用站点真实形状的样本锁住解析, 避免下次字段再变时又静默变空。

function jsonResponse(body: unknown): Response {
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
}

const filterIndex = {
    schemaVersion: 2,
    cols: ['id', 'code', 'title', 'score', 'scope', 'cover', 'date', 'sub', 'ltx', 'cats', 'actors'],
    categories: [
        { id: 0, name: '中出', raw: '中出', dimension: 'action', aliases: ['Creampie'] },
        { id: 1, name: '巨乳', raw: '巨乳', dimension: 'body', aliases: [] },
    ],
    videos: [
        [3, 'IPX-811', '同房嗑药NTR凌辱实录', 2549, 0, 1, '2022-02-08', 1, 1, [0, 1], [['actor-kzx6', '田中柠檬']]],
        [1, 'LAFBD-41', '林间少女41', 1560, 1, 1, '2015-02-10', 1, 0, [0], [['actor-21Jp', '大桥未久']]],
        [491, 'FC2-4025269', '神秘秘宝降临', 932, 2, 1, '2023-11-14', 1, 0, [], []],
        [999, 'NOCOVER-1', '没有封面的行', 100, 0, 0, '2024-01-01', 0, 0, [], []],
    ],
};

const searchIndex = {
    schemaVersion: 3,
    cols: ['id', 'code', 'title', 'score', 'scope', 'cover', 'date', 'sub', 'rank', 'actors', 'ltx'],
    videos: [
        [3, 'IPX-811', '同房嗑药NTR凌辱实录', 2549, 0, 'https://c0.example/3.jpg', '2022-02-08', 1, 12, [], 1],
        [1, 'LAFBD-41', '林间少女41', 1560, 1, 'https://c0.example/1.jpg', '2015-02-10', 1, 345, [], 0],
    ],
};

const pickPage = `<html><script type="application/json" id="lucky-data">${JSON.stringify({
    videos: {
        1: { videoId: 1, code: 'LAFBD-41', durationMinutes: 121 },
        3: { videoId: 3, code: 'IPX-811', durationMinutes: 150 },
    },
})}</script></html>`;

beforeEach(() => {
    ENV.AV_REQUEST_DELAY = 0;
    ENV.AV_TIMEOUT = 5;
    globalThis.fetch = jest.fn(async (input: any) => {
        const url = String(typeof input === 'string' ? input : input.url);
        if (url.endsWith('/filter-index.json'))
            return jsonResponse(filterIndex);
        if (url.endsWith('/search-index.json'))
            return jsonResponse(searchIndex);
        if (url.endsWith('/pick/'))
            return new Response(pickPage, { status: 200, headers: { 'content-type': 'text/html' } });
        throw new Error(`未预期请求: ${url}`);
    }) as any;
});

it('列式 filter-index 能解析成片库, 不再整库丢光', async () => {
    const library = await loadLibrary();

    expect(library.videos).toHaveLength(3); // 第 4 行 cover=0, 与旧逻辑一致跳过
    const ipx = library.videos.find(v => v.code === 'IPX-811')!;
    expect(ipx).toMatchObject({
        videoId: 3,
        score: 2549,
        scope: 'censored',
        releaseDate: '2022-02-08',
        year: 2022,
        coverUrl: 'https://static.javranking.cc/video/cover/3.webp',
        tags: ['中出', '巨乳'],
    });
    expect(ipx.actorLinks).toEqual([{ name: '田中柠檬', slug: 'actor-kzx6' }]);
    expect(library.videos.find(v => v.code === 'LAFBD-41')!.scope).toBe('uncensored');
    expect(library.videos.find(v => v.code === 'FC2-4025269')!.scope).toBe('fc2');
    expect(library.years).toEqual([2023, 2022, 2015]);
});

it('列式 search-index 的 rank 能合并进片库', async () => {
    const library = await loadLibrary();
    expect(library.videos.find(v => v.code === 'IPX-811')!.rank).toBe(12);
    expect(library.videos.find(v => v.code === 'LAFBD-41')!.rank).toBe(345);
});

it('精选池按 id 填充后, 无参数 /av 能选到片', async () => {
    const library = await fillLuckyPool(await loadLibrary());
    expect(library.luckyIds).toEqual(new Set([1, 3]));
    expect(library.durations.get(1)).toBe(121);

    const args = parseArgs([], library);
    const result = chooseVideo(library, args, { useLuckyPool: true });
    expect(['IPX-811', 'LAFBD-41']).toContain(result.video.code);
});

it('精选池 id 全部对不上片库时, 退回全库而不是报"没找到"', async () => {
    const library = await loadLibrary();
    library.luckyIds = new Set([123456, 654321]);

    const result = chooseVideo(library, parseArgs([], library), { useLuckyPool: true });
    expect(result.video.code).toBeTruthy();
    expect(result.note).toContain('全库');
});
