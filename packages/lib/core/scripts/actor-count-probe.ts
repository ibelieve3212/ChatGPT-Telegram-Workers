// 查"相澤南"在真实片库里到底有多少部, 为什么 /av 只报 5 部。
// 用法: npx tsx scripts/actor-count-probe.ts /e/tmp/zh-full.json
import { readFileSync } from 'node:fs';
import { toSimplified } from '../src/telegram/command/av/t2s';

const raw = JSON.parse(readFileSync(process.argv[2] ?? '/e/tmp/zh-full.json', 'utf-8'));
const cols: string[] = raw.cols;
const rows: any[][] = raw.videos;

console.log(`片库总行数: ${rows.length}`);

function rowAsObject(row: any[]): Record<string, any> {
    const out: Record<string, any> = {};
    cols.forEach((col, i) => {
        out[col] = row[i];
    });
    return out;
}

// 演员名的所有写法分布: 同一个演员在库里的 name 有几种拼法
const nameCount = new Map<string, number>();
for (const row of rows) {
    const r = rowAsObject(row);
    for (const [, name] of r.actors ?? []) {
        const trimmed = String(name).trim();
        if (!trimmed) {
            continue;
        }
        nameCount.set(trimmed, (nameCount.get(trimmed) ?? 0) + 1);
    }
}

// 找出所有"看起来是相泽南"的写法: 去掉假名后与"相泽南"同形, 或含"相沢/相泽"
const variants = [...nameCount.entries()]
    .filter(([name]) => {
        const simple = toSimplified(name);
        return simple.includes('相泽') || name.includes('相沢') || name.includes('相泽');
    })
    .sort((a, b) => b[1] - a[1]);

console.log('\n片库里"相沢/相泽"开头的演员名写法 (写法 -> 挂名的作品数):');
let exactTotal = 0;
let kanaTotal = 0;
for (const [name, count] of variants) {
    const simple = toSimplified(name);
    const isExact = simple === '相泽南';
    if (isExact) {
        exactTotal += count;
    } else {
        kanaTotal += count;
    }
    console.log(`  ${name.padEnd(20)} ${String(count).padStart(3)} 部 ${isExact ? '<- 简体后 === "相泽南"' : ''}`);
}
console.log(`\n简体后 === "相泽南" 的写法合计: ${exactTotal} 部`);
console.log(`其他写法(假名等)合计: ${kanaTotal} 部`);
console.log(`两组合计: ${exactTotal + kanaTotal} 部`);

// findVideos 的行为: 番号直查 0 命中后, 按演员名 includes 匹配, 再 slice(0, 5)
const target = toSimplified('相澤南');
const matched = rows
    .map(rowAsObject)
    .filter(r => (r.actors ?? []).some(([, name]: [string, string]) => toSimplified(String(name)).includes(target)));
const sorted = matched.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));
console.log(`\nfindVideos 实际逻辑: 名字含"相泽南"的共 ${matched.length} 部, 按战力排序后 slice(0,5) 取:`);
for (const r of sorted.slice(0, 5)) {
    console.log(`  ${r.code} 战力 ${r.score}`);
}
console.log(`被 slice 截掉: ${Math.max(0, matched.length - 5)} 部`);
