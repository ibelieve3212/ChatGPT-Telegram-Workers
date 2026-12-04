// /av 的参数解析与选片。纯函数, 不碰网络, 便于单测。
import type { AvArgs, AvLibrary, AvVideo } from './types';
import { toSimplified } from './t2s';

// 有码 / 无码 / FC2 的各种叫法
const SCOPE_WORDS: Record<string, string> = {
    有码: 'censored',
    有碼: 'censored',
    骑兵: 'censored',
    騎兵: 'censored',
    censored: 'censored',
    马赛克: 'censored',
    馬賽克: 'censored',
    无码: 'uncensored',
    無碼: 'uncensored',
    步兵: 'uncensored',
    无修正: 'uncensored',
    無修正: 'uncensored',
    uncensored: 'uncensored',
    fc2: 'fc2',
};

export const SCOPE_LABEL: Record<string, string> = {
    censored: '有码',
    uncensored: '无码',
    fc2: 'FC2',
};

// 「换一个」的各种写法: 用户会打 换一部 / 换一批 / 下一部 / 再抽一个
// 动词 x 中间字 x 量词 生成, 免得漏掉「换一批」这类同族说法。
const REROLL_VERBS = ['换', '另', '再', '重', '下'];
const REROLL_MIDDLES = ['', '来', '抽', '换'];
const REROLL_UNITS = ['', '一个', '一部', '一批', '一张', '一片', '一套', '一组', '一条', '一批片', '一次', '一遍', '个', '部', '张', '批', '片', '套', '组', '条', '次'];
const REROLL_WORDS = new Set(['next', 'reroll', 'r']);

for (const verb of REROLL_VERBS) {
    for (const middle of REROLL_MIDDLES) {
        // 「换换」「下来」「下抽」不成词
        if (middle === '换' && verb !== '再') {
            continue;
        }
        if (verb === '下' && (middle === '来' || middle === '抽')) {
            continue;
        }
        for (const unit of REROLL_UNITS) {
            REROLL_WORDS.add(`${verb}${middle}${unit}`);
        }
    }
}

const HELP_WORDS = new Set(['帮助', 'help', '?', '？', '-h', '--help']);
const IGNORED_WORDS = new Set(['全部', 'all', '随便', '随机']);

export function isHelpWord(word: string): boolean {
    // 命令词统一按简体比对: 用户打「幫助」也要认
    return HELP_WORDS.has(toSimplified(word.trim().replace(/^#+/, '')).toLowerCase());
}

/**
 * 番号归一化: 删 - _ 空格, 去掉 FC2 的 ppv 前缀, 转小写。
 * FC2 官方售卖页叫 FC2-PPV-2549115, 站点写 FC2-2549115, 同一个编号。
 */
export function normCode(code?: string): string {
    let out = (code ?? '').replace(/[-_\s]/g, '').toLowerCase();
    if (out.startsWith('fc2ppv')) {
        out = `fc2${out.slice(6)}`;
    }
    return out;
}

/**
 * 从一段文字里提取番号, 供「回复一条含番号的消息再发 /av」使用。
 * 支持 START-672 / MIAB-009 / FC2-PPV-2549115 / 1KRMV-279 这类常见写法;
 * 要求至少含一个字母, 所以日期、时间、纯数字不会被误当成番号。
 */
export function extractAvCode(text?: string | null): string | null {
    if (!text) {
        return null;
    }
    const match = text.match(/\b(?=[\w-]*[A-Z])\w{1,8}(?:[-_]\w{1,8})*[-_]?\d{2,7}\b/i);
    return match ? match[0] : null;
}

const ASCII_WORD = /^\w+$/;
// 假名 + 汉字: 只要含这两种字符之一就走「中文名字」的子串匹配
const CJK = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;

/**
 * 看起来像番号: 纯 ASCII、同时含字母和数字、带长度。
 * 这类参数不能再拿去比题材 —— 真实分类里有别名 '69', 'ssis-698'.includes('69')
 * 会让整条番号被当成「69体位」, 随机抽出一部毫不相干的片子。
 */
export function looksLikeCode(word: string): boolean {
    const text = word.trim();
    if (text.length < 4 || !/^\w[\w-]*$/.test(text)) {
        return false;
    }
    return /[a-z]/i.test(text) && /\d/.test(text);
}

// 题材名匹配: 先精确, 再子串(记录第一个命中作为兜底)
export function matchCategory(word: string, library: AvLibrary): string | null {
    if (looksLikeCode(word)) {
        return null;
    }
    const target = toSimplified(word).toLowerCase();
    if (target.length < 2) {
        return null;
    }
    const tokens = target.split(/[^a-z0-9]+/).filter(Boolean);
    let fallback: string | null = null;
    for (const category of library.categories.values()) {
        const names = [category.name, category.raw, ...(category.aliases ?? [])];
        for (const name of names) {
            if (!name) {
                continue;
            }
            const low = toSimplified(name).toLowerCase();
            if (target === low) {
                return category.name;
            }
            if (fallback !== null) {
                continue;
            }
            if (!CJK.test(low) && ASCII_WORD.test(low)) {
                // 纯 ASCII 名字只认「整词」, 不做子串: '69' 不该命中 'ssis-698'
                if (tokens.includes(low)) {
                    fallback = category.name;
                }
                continue;
            }
            if (low.length >= 2 && (low.includes(target) || target.includes(low))) {
                fallback = category.name;
            }
        }
    }
    return fallback;
}

// 句尾语气词: 用户会打「换一个吧」「换一部呗」
const TAIL_PARTICLES = /[吧呗呀啊嘛哈哦呢]+$/u;
// 连写切分只对中文 reroll 词生效, 避免把 ASCII 番号或 'r'/'next' 切掉
const CJK_REROLL_WORDS = [...REROLL_WORDS]
    .filter(word => CJK.test(word) && word.length >= 2)
    .sort((a, b) => b.length - a.length);

/**
 * 把一个 token 展开成 0~2 个词: '相泽南换一个' -> ['相泽南', '换一个'],
 * '换一个吧' -> ['换一个']。中文不写空格是常态, 这条兜住它。
 */
function expandToken(raw: string): string[] {
    const word = raw.trim().replace(/^#+/, '');
    if (!word) {
        return [];
    }
    // 大小写留着后面当番号查; 判词时先繁->简再转小写(「換一個」要认成 reroll)
    const bare = word.replace(TAIL_PARTICLES, '');
    if (REROLL_WORDS.has(toSimplified(bare).toLowerCase())) {
        return [bare];
    }
    // 连写切分在简体形上做, 再按长度换算回原词: '相澤南換一個' -> '相澤南' + '換一個'
    const simplified = toSimplified(bare);
    for (const reroll of CJK_REROLL_WORDS) {
        const at = simplified.indexOf(reroll);
        if (at < 0) {
            continue;
        }
        const head = bare.slice(0, at);
        const tail = bare.slice(at + reroll.length);
        if (head.length === 0) {
            // '换个相泽南': reroll 在前, 后面还有关键词才切
            return tail.length >= 2 ? [reroll, tail] : [bare];
        }
        // 前面至少留 2 个字符, 不然 '换一个' 自己会被切成空串 + 自己
        if (head.length < 2) {
            continue;
        }
        return tail ? [head, reroll, tail] : [head, reroll];
    }
    return [bare];
}

export function parseArgs(parts: string[], library: AvLibrary): AvArgs {
    const args: AvArgs = { scope: null, year: null, tags: [], reroll: false, unknown: [] };
    for (const word of parts.flatMap(expandToken)) {
        // 关键词(换一个/无码/帮助/随便...)按简体判定, 题材与演员名各自还会再归一
        const low = toSimplified(word).toLowerCase();
        if (REROLL_WORDS.has(low)) {
            args.reroll = true;
            continue;
        }
        if (/^(?:19|20)\d{2}$/.test(low)) {
            args.year = Number.parseInt(low, 10);
            continue;
        }
        if (SCOPE_WORDS[low]) {
            args.scope = SCOPE_WORDS[low];
            continue;
        }
        if (IGNORED_WORDS.has(low)) {
            continue;
        }
        // 番号形状先按番号处理, 不给题材匹配的机会(否则会被短别名吃掉)
        if (looksLikeCode(word)) {
            args.unknown.push(word);
            continue;
        }
        const category = matchCategory(word, library);
        if (category) {
            args.tags.push(category);
        } else {
            // 存归一化后的词, 后面拿来当番号/演员名直查
            args.unknown.push(word);
        }
    }
    return args;
}

// 单次查询最多带回多少部: 真实数据里「相泽南」有 181 部, 旧默认值 5 会把绝大多数静默丢掉。
// 300 足以覆盖常见演员的全部作品, 又能挡住「泽」这种一字宽查询一次拖出上千条。
export const MAX_LOOKUP_HITS = 300;

/** 按番号或演员名直查。番号会忽略 - _ 空格, 两种 FC2 写法都认。 */
export function findVideos(library: AvLibrary, word: string, limit = MAX_LOOKUP_HITS): AvVideo[] {
    const target = normCode(word);
    let hits = library.videos.filter(video => normCode(video.code) === target);
    if (hits.length === 0) {
        hits = library.videos.filter(video => target !== '' && normCode(video.code).includes(target));
    }
    if (hits.length === 0 && target.length >= 2) {
        const query = toSimplified(target);
        hits = library.videos.filter(video =>
            (video.actorLinks ?? []).some(actor => toSimplified(actor.name ?? '').toLowerCase().includes(query)));
    }
    return hits.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, limit);
}

function hashSeed(text: string): number {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
}

// xorshift32: 同一个种子出同一串随机数, 跨天/跨进程稳定
function createRandom(seed: number): () => number {
    let state = seed || 1;
    return () => {
        state ^= state << 13;
        state >>>= 0;
        state ^= state >>> 17;
        state ^= state << 5;
        state >>>= 0;
        return state / 4294967296;
    };
}

function weightedPick(pool: AvVideo[], random: () => number): AvVideo {
    const low = Math.min(...pool.map(video => video.score ?? 0));
    const weights = pool.map(video => Math.max(1, (video.score ?? 0) - low + 60));
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    let ticket = random() * total;
    for (let i = 0; i < pool.length; i += 1) {
        ticket -= weights[i];
        if (ticket <= 0) {
            return pool[i];
        }
    }
    return pool[pool.length - 1];
}

export interface PickOptions {
    scope: string | null;
    year: number | null;
    tags: string[];
    reroll: boolean;
    avoid?: number | null;
    onlyIds?: Set<number> | null;
    today?: string;
    minScore?: number;
    random?: () => number;
}

/**
 * 按战力分加权随机。
 * 种子 = 日期 + 筛选条件: 同一天同一条件结果稳定, 条件一变就重新摇;
 * reroll(换一个) 用真随机并避开上一次那部。
 */
export function pickVideo(library: AvLibrary, options: PickOptions): AvVideo {
    const { scope, year, tags, reroll, avoid = null, onlyIds = null } = options;
    const minScore = options.minScore ?? 0;
    const pool = library.videos.filter((video) => {
        if (onlyIds && !onlyIds.has(video.videoId)) {
            return false;
        }
        if (scope && video.scope !== scope) {
            return false;
        }
        if (year && video.year !== year) {
            return false;
        }
        if (tags.length > 0 && !tags.every(tag => video.tags.includes(tag))) {
            return false;
        }
        return (video.score ?? 0) >= minScore;
    });
    if (pool.length === 0) {
        throw new LookupError('没有符合条件的影片');
    }

    const random = options.random ?? (reroll
        ? Math.random
        : createRandom(hashSeed([
                options.today ?? new Date().toISOString().slice(0, 10),
                scope ?? '',
                String(year ?? ''),
                [...tags].sort().join(','),
                onlyIds ? 'lucky' : 'all',
            ].join('|'))));

    let chosen = weightedPick(pool, random);
    if (avoid !== null) {
        for (let i = 0; i < 30 && chosen.videoId === avoid; i += 1) {
            chosen = weightedPick(pool, random);
        }
    }
    return chosen;
}

export class LookupError extends Error {
    constructor(message: string) {
        super(message);
        this.name = 'LookupError';
    }
}

export interface ChooseResult {
    video: AvVideo;
    note: string | null;
}

/**
 * 带逐级放宽的选片: 先按全部题材, 没货就逐个去掉题材, 再没货放宽年份。
 * 范围(有码/无码/FC2)是硬条件, 永不放宽 —— 要的是无码却给有码就是错。
 */
export function chooseVideo(
    library: AvLibrary,
    args: AvArgs,
    options: { avoid?: number | null; useLuckyPool: boolean; minScore?: number; today?: string } = { useLuckyPool: true },
): ChooseResult {
    const { scope, year } = args;
    const tags = [...args.tags];
    const useLucky = options.useLuckyPool && !scope && !year && tags.length === 0;
    const onlyIds = useLucky && library.luckyIds.size > 0 ? library.luckyIds : null;

    const ladder: Array<{ tags: string[]; year: number | null; note: string | null }> = [
        { tags, year, note: null },
    ];
    const dropped: string[] = [];
    const remaining = [...tags];
    while (remaining.length > 0) {
        dropped.unshift(remaining.pop() as string);
        if (remaining.length > 0) {
            ladder.push({
                tags: [...remaining],
                year,
                note: `加上「${dropped.join('、')}」就没货了，只按「${remaining.join('、')}」筛`,
            });
        } else {
            ladder.push({
                tags: [],
                year,
                note: `题材「${dropped.join('、')}」没货，已去掉题材条件`,
            });
        }
    }
    if (year) {
        ladder.push({ tags: [], year: null, note: `${year} 年的没货，已放宽到全部年份` });
    }

    const tryLadder = (ids: Set<number> | null, prefix: string | null): ChooseResult | null => {
        for (const step of ladder) {
            try {
                const video = pickVideo(library, {
                    scope,
                    year: step.year,
                    tags: step.tags,
                    reroll: args.reroll,
                    avoid: options.avoid ?? null,
                    onlyIds: ids,
                    minScore: options.minScore,
                    today: options.today,
                });
                const notes = [prefix, step.note].filter((note): note is string => Boolean(note));
                return { video, note: notes.length > 0 ? notes.join('；') : null };
            } catch (e) {
                if (!(e instanceof LookupError)) {
                    throw e;
                }
            }
        }
        return null;
    };

    const picked = tryLadder(onlyIds, null);
    if (picked) {
        return picked;
    }
    // 精选池是站点某天的快照, 片库更新后 id 可能整批对不上; 不能因此报「没找到」, 退回全库。
    if (onlyIds) {
        const fallback = tryLadder(null, '精选池里的片子不在当前片库，已退回全库');
        if (fallback) {
            return fallback;
        }
    }
    throw new LookupError('没有符合条件的影片');
}
