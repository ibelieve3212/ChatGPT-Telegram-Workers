// 用站点真实索引复现「番号被当成题材」的匹配漂移。
//
// 只读本地已下载的 filter-index.json, 不联网:
//   node/tsx 会走 data.ts 的解析逻辑(列式 -> 对象), 分类表也来自同一份数据。
//
// 用法(在 packages/lib/core 下):
//   ../../../node_modules/.bin/tsx scripts/av-drift-check.ts <filter-index.json>
import type { AvLibrary } from '../src/telegram/command/av/types';
import { readFileSync } from 'node:fs';
import { findVideos, matchCategory, parseArgs, pickVideo } from '../src/telegram/command/av/pick';

const raw = JSON.parse(readFileSync(process.argv[2], 'utf-8'));
const cols: string[] = raw.cols;
const rows: any[][] = raw.videos;

function rowAsObject(row: any[]): Record<string, any> {
    const out: Record<string, any> = {};
    cols.forEach((col, i) => {
        out[col] = row[i];
    });
    return out;
}

const categoryName = new Map<number, string>();
const categories = new Map<number, any>();
for (const category of raw.categories) {
    categories.set(category.id, category);
    categoryName.set(category.id, category.name);
}

const videos = rows.map((row) => {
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
    } as any;
});

const library: AvLibrary = {
    videos,
    categories,
    years: [],
    luckyIds: new Set(),
    durations: new Map(),
};

console.log(`片库: ${videos.length} 部 | 分类: ${categories.size} 个`);

const queries = ['SSIS-698', 'MIAB-317', 'SSIS-698 无码', 'IPX-811', 'SSIS-9999', '相澤南', '69体位', '巨乳 2024'];
for (const query of queries) {
    const parts = query.split(/\s+/);
    const args = parseArgs(parts, library);
    const cat = matchCategory(parts[0], library);
    const hits = args.unknown.length > 0 ? findVideos(library, args.unknown[0]) : [];
    console.log(`\n查询 ${JSON.stringify(query)}`);
    console.log(`  parseArgs -> tags=${JSON.stringify(args.tags)} unknown=${JSON.stringify(args.unknown)} scope=${args.scope}`);
    console.log(`  matchCategory(${JSON.stringify(parts[0])}) -> ${JSON.stringify(cat)}`);
    console.log(`  findVideos 命中: ${hits.length} -> ${hits.slice(0, 3).map(v => `${v.code}(id=${v.videoId})`).join(', ') || '-'}`);
    if (args.tags.length > 0 || args.scope || args.year) {
        try {
            const picked = pickVideo(library, {
                tags: args.tags,
                scope: args.scope,
                year: args.year,
                minScore: 0,
                useLuckyPool: false,
                seed: 1,
                exclude: null,
            });
            console.log(`  最终卡片(按条件随机): ${picked.code}(id=${picked.videoId}) | ${picked.title}`);
        } catch (e) {
            console.log(`  最终卡片: LookupError -> ${(e as Error).message}`);
        }
    }
}

// 「换一个」轮转: 模拟同一会话连续发 相泽南 + 换一部, 看是否逐部切换且不重复
const actorHits = findVideos(library, '相泽南');
console.log(`
相泽南命中 ${actorHits.length} 部: ${actorHits.map(v => v.code).join(', ')}`);
let avoid: number | null = null;
const seen: string[] = [];
for (let i = 0; i < actorHits.length + 1; i += 1) {
    const hits = actorHits;
    let chosen = hits[0];
    if (avoid !== null && hits.length > 1) {
        const at = hits.findIndex(v => v.videoId === avoid);
        chosen = hits[(at + 1 + hits.length) % hits.length];
    }
    seen.push(chosen.code);
    avoid = chosen.videoId;
}
console.log(`轮转序列: ${seen.join(' -> ')}`);
console.log(`是否逐部覆盖: ${new Set(seen.slice(0, actorHits.length)).size === actorHits.length ? '是' : '否'}`);
