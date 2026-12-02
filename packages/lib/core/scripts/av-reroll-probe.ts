import type { AvLibrary } from '../src/telegram/command/av/data';
// 探针: 实测 handler 入口的切词 + parseArgs, 看哪些「换一个」写法真的被接受。
// 用法: tsx scripts/av-reroll-probe.ts
import { parseArgs } from '../src/telegram/command/av/pick';

const library: AvLibrary = {
    videos: [],
    byCode: new Map(),
    categories: new Map(),
    years: [],
    luckyIds: new Set(),
    durations: new Map(),
};

// 和 index.ts 完全一致的切词方式: subcommand.trim().split(/\s+/)
const split = (subcommand: string) => subcommand.trim().split(/\s+/).filter(Boolean);

const cases = [
    '相泽南 换一个',
    '相泽南 换一部',
    '相泽南 换',
    '相泽南 再来一个',
    '相泽南 下一部',
    '相泽南 下一个',
    '相泽南 再抽',
    '相泽南 换一个 无码',
    '无码 相泽南 换一个',
    '相泽南换一个',
    '相泽南换一部',
    '换一个 相泽南',
    'SSIS-698 换一个',
    '相泽南 换一个吧',
    '相泽南 再来一部',
    '相泽南换一个无码',
    '换一个吧 相泽南',
    '巨乳 2024 换一部',
    '相泽南 换个',
    '相泽南换一个无码吧',
    '换个相泽南',
    'SSIS-698',
    '120618_393',
    '巨乳',
];

console.log(`${'输入'.padEnd(20)} | reroll | unknown          | 判定`);
console.log('-'.repeat(78));
for (const text of cases) {
    const args = parseArgs(split(text), library);
    const ok = args.reroll ? '✅ 认' : '❌ 不认';
    const reroll = String(args.reroll).padEnd(6);
    const unknown = JSON.stringify(args.unknown).padEnd(16);
    console.log(`${text.padEnd(20)} | ${reroll} | ${unknown} | ${ok}`);
}
