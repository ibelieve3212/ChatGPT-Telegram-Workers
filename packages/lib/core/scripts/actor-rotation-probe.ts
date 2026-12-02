// 用真实片库验证: 放开上限后「相泽南」能拿出多少部, 轮转能走到第几部。
// 用法: npx tsx scripts/actor-rotation-probe.ts /e/tmp/zh-full.json
import type { AvLibrary, AvVideo } from '../src/telegram/command/av/data';
import { readFileSync } from 'node:fs';
import { findVideos, MAX_LOOKUP_HITS } from '../src/telegram/command/av/pick';

const raw = JSON.parse(readFileSync(process.argv[2] ?? '/e/tmp/zh-full.json', 'utf-8'));
const cols: string[] = raw.cols;

function rowAsObject(row: any[]): Record<string, any> {
    const out: Record<string, any> = {};
    cols.forEach((col, i) => {
        out[col] = row[i];
    });
    return out;
}

const categoryName = new Map<number, string>(raw.categories.map((c: { id: number; name: string }) => [c.id, c.name]));
const videos: AvVideo[] = (raw.videos as any[][]).map((row) => {
    const r = rowAsObject(row);
    return {
        videoId: r.id,
        code: r.code,
        title: r.title,
        score: r.score,
        coverUrl: `https://static.javranking.cc/video/cover/${r.id}.webp`,
        releaseDate: r.date,
        year: r.date ? Number.parseInt(String(r.date).slice(0, 4), 10) : undefined,
        scope: r.scope === 0 ? 'censored' : r.scope === 1 ? 'uncensored' : 'fc2',
        tags: (r.cats ?? []).map((id: number) => categoryName.get(id)).filter(Boolean),
        rankingAppearances: [],
        actorLinks: (r.actors ?? []).map(([slug, name]: [string, string]) => ({ slug, name })),
    } as AvVideo;
});

const library: AvLibrary = {
    videos,
    byCode: new Map(videos.map(v => [v.code, v])),
    categories: new Map(raw.categories.map((c: any) => [c.id, { id: c.id, name: c.name, raw: c.name, aliases: c.aliases }])),
    years: [],
    luckyIds: new Set(),
    durations: new Map(),
};

console.log(`片库: ${videos.length} 部 | 上限 MAX_LOOKUP_HITS=${MAX_LOOKUP_HITS}`);

for (const query of ['相泽南', '相澤南', '三上']) {
    const hits = findVideos(library, query);
    console.log(`\n查询 "${query}": findVideos 返回 ${hits.length} 部${hits.length >= MAX_LOOKUP_HITS ? '(已触顶)' : ''}`);
    if (hits.length > 0) {
        console.log(`  第 1 部 : ${hits[0].code} 战力 ${hits[0].score}`);
        if (hits.length > 5) {
            console.log(`  第 6 部 : ${hits[5].code} 战力 ${hits[5].score}  <- 旧代码在这里之后就丢了`);
        }
        if (hits.length > 49) {
            console.log(`  第 50 部: ${hits[49].code} 战力 ${hits[49].score}`);
        }
        console.log(`  最后一部: ${hits[hits.length - 1].code} 战力 ${hits[hits.length - 1].score}`);
    }
}

// 模拟连按 200 次「换一部」, 看是否每个位置都能轮到且不重复
const hits = findVideos(library, '相泽南');
let avoid: number | null = null;
const seen = new Set<number>();
for (let i = 0; i < hits.length + 2; i += 1) {
    let chosen = hits[0];
    if (avoid !== null && hits.length > 1) {
        const at = hits.findIndex(item => item.videoId === avoid);
        chosen = hits[(at + 1 + hits.length) % hits.length];
    }
    seen.add(chosen.videoId);
    avoid = chosen.videoId;
}
console.log(`\n轮转 ${hits.length + 2} 次: 覆盖 ${seen.size} 个不同作品(共 ${hits.length} 部命中)`);
console.log(`是否逐部覆盖: ${seen.size === hits.length ? '是' : `否, 少 ${hits.length - seen.size} 部`}`);
