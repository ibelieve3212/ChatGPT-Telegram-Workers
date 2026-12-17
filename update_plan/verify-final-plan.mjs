#!/usr/bin/env node
// 定稿方案自检脚本:
// 1. 核对 AI_COMPANION_PLAN_FINAL.md 已整合 v2 审核的 3 项修订 + 2 项源码注意点
// 2. 实测定稿版按 source 拆分的 4 组开关矩阵（确认 0 语义冲突）
// 3. 实测定稿版多步 <draw> 解析器参考实现（9 组用例，覆盖 v1 全部 7 例 + [SKIP] 冲突 + 重复/超限 refs）
// 4. 实测仓库真实 dedup.ts 的 claimMessage(..., true) 并发去重与异常止损行为
//
// 运行: node update_plan/verify-final-plan.mjs

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const finalPlan = readFileSync(resolve(here, 'AI_COMPANION_PLAN_FINAL.md'), 'utf8').replace(/\r\n/g, '\n');

console.log('=== 1. 定稿文档收口检查 ===');
const docChecks = [
    ['群聊流唯一写入点(GroupMention 不写流)', 'GroupMention` 只负责打标记，不在其中写流'],
    ['主动关闭时普通消息仍入流', '即使关闭主动插话，普通群消息也必须经过去重与命令过滤后进入群聊流'],
    ['按 source 区分未点名求图与自主配图', "source === 'unmentioned_request'"],
    ['DRY_RUN 明确计入 Gate 预算', 'Gate 评估本身仍会产生模型请求'],
    ['memory 数据库启动告警', "config?.database?.type === 'memory'"],
    ['claimMessage 写入异常吞错停调度', 'claimMessage 写入异常, 停止本次主动调度'],
];
for (const [label, marker] of docChecks) {
    assert.ok(finalPlan.includes(marker), `定稿缺少条款: ${label}`);
    console.log(`  ✓ ${label}`);
}

console.log('\n=== 2. 定稿按 source 分层开关矩阵（预期 0 差异） ===');
function allowDrawBySource(source, cfg) {
    if (!cfg.autoImageEnable) return false;
    if (source === 'mentioned' || source === 'edit_reply') return true;
    if (!cfg.polling || !cfg.proactiveEnable || cfg.dryRun) return false;
    if (source === 'unmentioned_request') return cfg.unmentionedEnable;
    if (source === 'proactive_meme') return cfg.proactiveMemeEnable;
    return false;
}

let matrixDiff = 0;
for (const unmentionedEnable of [false, true]) {
    for (const proactiveMemeEnable of [false, true]) {
        const cfg = {
            autoImageEnable: true,
            polling: true,
            proactiveEnable: true,
            dryRun: false,
            unmentionedEnable,
            proactiveMemeEnable,
        };
        const reqOk = allowDrawBySource('unmentioned_request', cfg);
        const memeOk = allowDrawBySource('proactive_meme', cfg);
        if (reqOk !== unmentionedEnable || memeOk !== proactiveMemeEnable) {
            matrixDiff += 1;
        }
        assert.equal(reqOk, unmentionedEnable);
        assert.equal(memeOk, proactiveMemeEnable);
        console.log(
            `  ✓ 未点名求图=${Number(unmentionedEnable)} 自主配图=${Number(proactiveMemeEnable)} | `
            + `unmentioned_request=${Number(reqOk)} proactive_meme=${Number(memeOk)}`,
        );
    }
}
assert.equal(matrixDiff, 0);
// 影子模式 DRY_RUN=true: 仅拦截主动来源，不影响被动点名/回复改图
const dryCfg = {
    autoImageEnable: true,
    polling: true,
    proactiveEnable: true,
    dryRun: true,
    unmentionedEnable: true,
    proactiveMemeEnable: true,
};
assert.equal(allowDrawBySource('unmentioned_request', dryCfg), false);
assert.equal(allowDrawBySource('proactive_meme', dryCfg), false);
assert.equal(allowDrawBySource('mentioned', dryCfg), true);
assert.equal(allowDrawBySource('edit_reply', dryCfg), true);
console.log('  ✓ DRY_RUN=true 拦截主动来源，放行 mentioned / edit_reply');
console.log(`  结果: 4 组配置 0 差异 + DRY_RUN 隔离通过`);

console.log('\n=== 3. 定稿版多步 <draw> 解析器参考实现（11 组用例） ===');
function findCodeRanges(text) {
    const ranges = [];
    const fenced = /```[\s\S]*?```/g;
    for (const m of text.matchAll(fenced)) {
        ranges.push([m.index, m.index + m[0].length]);
    }
    const inRanges = idx => ranges.some(([s, e]) => idx >= s && idx < e);
    const inline = /`[^`\n]+`/g;
    for (const m of text.matchAll(inline)) {
        if (!inRanges(m.index)) {
            ranges.push([m.index, m.index + m[0].length]);
        }
    }
    return ranges;
}

function stripNonCodeDrawTags(text) {
    const ranges = findCodeRanges(text).sort((a, b) => a[0] - b[0]);
    let out = '';
    let pos = 0;
    const clean = chunk => chunk.replace(/<\/?draw(?:\s[^>\n]*)?>?/g, '');
    for (const [s, e] of ranges) {
        if (s > pos) out += clean(text.slice(pos, s));
        out += text.slice(s, e);
        pos = e;
    }
    if (pos < text.length) out += clean(text.slice(pos));
    return out.trim();
}

function parseCompanionOutput(rawText) {
    const text = rawText.replace(/\r\n/g, '\n');
    const trimmed = text.trim();
    if (trimmed === '[SKIP]') {
        return { kind: 'skip' };
    }
    const codeRanges = findCodeRanges(text);
    const insideCode = idx => codeRanges.some(([s, e]) => idx >= s && idx < e);

    const opens = [...text.matchAll(/<draw(?:\s[^>\n]*)?>/g)].filter(m => !insideCode(m.index));
    const closes = [...text.matchAll(/<\/draw>/g)].filter(m => !insideCode(m.index));
    const bareOpens = [...text.matchAll(/<draw\b/g)].filter(m => !insideCode(m.index));

    // 与 [SKIP] 冲突
    if (trimmed.includes('[SKIP]') && (bareOpens.length > 0 || closes.length > 0)) {
        return { kind: 'rejected', safeText: stripNonCodeDrawTags(text.replace(/\[SKIP\]/g, '')), reason: 'skip_conflict' };
    }
    // 非代码区域没有任何 draw 标记 → 普通文本（代码块内的保留原样）
    if (bareOpens.length === 0 && closes.length === 0) {
        return { kind: 'text', text: trimmed };
    }
    // 残缺、嵌套或多个动作 → 拒绝，不泄漏标签
    if (bareOpens.length !== 1 || opens.length !== 1 || closes.length !== 1) {
        return { kind: 'rejected', safeText: stripNonCodeDrawTags(text), reason: 'malformed_or_multiple' };
    }
    const open = opens[0];
    const close = closes[0];
    if (close.index < open.index + open[0].length) {
        return { kind: 'rejected', safeText: stripNonCodeDrawTags(text), reason: 'order_invalid' };
    }
    // 必须位于末尾且独占一行
    const before = text.slice(0, open.index);
    const after = text.slice(close.index + close[0].length);
    const startsLine = before.length === 0 || before.endsWith('\n');
    const endsText = after.trim().length === 0;
    if (!startsLine || !endsText) {
        return { kind: 'rejected', safeText: stripNonCodeDrawTags(text), reason: 'not_standalone_tail_line' };
    }
    // 属性校验: 只允许空属性或 refs="id1,id2"
    const attrPart = open[0].slice('<draw'.length, -1).trim();
    let refs = [];
    if (attrPart.length > 0) {
        const attrMatch = attrPart.match(/^refs="([^"]*)"$/);
        if (!attrMatch) {
            return { kind: 'rejected', safeText: stripNonCodeDrawTags(text), reason: 'invalid_attr' };
        }
        const rawParts = attrMatch[1].split(',').map(s => s.trim());
        if (rawParts.length === 0 || rawParts.length > 4 || rawParts.some(p => !/^[1-9]\d*$/.test(p))) {
            return { kind: 'rejected', safeText: stripNonCodeDrawTags(text), reason: 'invalid_refs' };
        }
        refs = rawParts.map(Number);
        if (new Set(refs).size !== refs.length) {
            return { kind: 'rejected', safeText: stripNonCodeDrawTags(text), reason: 'duplicate_refs' };
        }
    }
    const prompt = text.slice(open.index + open[0].length, close.index).trim();
    if (prompt.length < 2 || prompt.length > 1500) {
        return { kind: 'rejected', safeText: stripNonCodeDrawTags(text), reason: 'invalid_prompt' };
    }
    return {
        kind: 'draw',
        mode: refs.length > 0 ? 'edit' : 'generate',
        refs,
        prompt,
        text: before.trim(),
    };
}

const parserCases = [
    ['纯生图', '<draw>画一只猫</draw>', 'draw', r => r.mode === 'generate' && r.refs.length === 0 && r.prompt === '画一只猫'],
    ['有底图', '戴上眼镜\n<draw refs="2041">给猫加墨镜</draw>', 'draw', r => r.mode === 'edit' && r.refs[0] === 2041 && r.text === '戴上眼镜'],
    ['代码示例', '```xml\n<draw>猫</draw>\n```', 'text', r => r.text.includes('<draw>猫</draw>')],
    ['行内引用', '格式为 <draw>猫</draw>，请解释。', 'rejected', r => !r.safeText.includes('<draw')],
    ['多个动作', '<draw>猫</draw>\n<draw>狗</draw>', 'rejected', r => !r.safeText.includes('<draw')],
    ['空引用', '<draw refs=", ,">加墨镜</draw>', 'rejected', r => !r.safeText.includes('<draw')],
    ['半截标签', '<draw>猫', 'rejected', r => !r.safeText.includes('<draw')],
    ['[SKIP] 与 draw 冲突', '[SKIP]\n<draw>画一只猫</draw>', 'rejected', r => !r.safeText.includes('<draw')],
    ['重复 refs', '<draw refs="10,10">改一下</draw>', 'rejected', r => r.reason === 'duplicate_refs'],
    ['超过 4 个 refs', '<draw refs="1,2,3,4,5">改一下</draw>', 'rejected', r => r.reason === 'invalid_refs'],
    ['非正整数 refs', '<draw refs="0,-1">改一下</draw>', 'rejected', r => r.reason === 'invalid_refs'],
];

for (const [name, input, expectedKind, check] of parserCases) {
    const res = parseCompanionOutput(input);
    assert.equal(res.kind, expectedKind, `${name}: expected ${expectedKind}, got ${res.kind}`);
    assert.ok(check(res), `${name}: post-condition failed: ${JSON.stringify(res)}`);
    console.log(`  ✓ ${name} -> ${res.kind}`);
}
console.log(`  结果: ${parserCases.length}/${parserCases.length} 全部通过`);

console.log('\n=== 4. 仓库真实 claimMessage(..., true) 并发与异常止损实测 ===');
const dedupSource = readFileSync(resolve(root, 'packages/lib/core/src/telegram/handler/dedup.ts'), 'utf8').replace(/\r\n/g, '\n');
const dedupScript = stripTypeScriptTypes(dedupSource.replace(/^import [^\n]+;$/gm, ''))
    .replace('export async function claimMessage', 'async function claimMessage') + '\nclaimMessage';
const loadClaim = db => runInNewContext(dedupScript, { ENV: { SAFE_MODE: false, DATABASE: db } });

const store = new Map();
const memDb = { get: async k => store.get(k), put: async (k, v) => store.set(k, v) };
const claim = loadClaim(memDb);
const accepted = (await Promise.all(Array.from({ length: 20 }, () => claim('companion-proactive:42:-100:msg:999', undefined, undefined, true)))).filter(Boolean).length;
assert.equal(accepted, 1);
assert.equal(await loadClaim(memDb)('companion-proactive:42:-100:msg:999', undefined, undefined, true), false);
console.log('  ✓ SAFE_MODE=false 下 20 次并发强制认领仅成功 1 次，跨实例复用 KV 重投被拒');

const failClaim = loadClaim({ get: async () => undefined, put: async () => { throw new Error('kv down'); } });
let stoppedOnError = false;
try {
    await failClaim('companion-proactive:42:-100:msg:1000', undefined, undefined, true);
} catch {
    stoppedOnError = true;
}
assert.equal(stoppedOnError, true);
console.log('  ✓ KV 写入异常可稳定捕获并触发停调度止损');

const localEntry = readFileSync(resolve(root, 'packages/apps/local/src/index.ts'), 'utf8');
assert.ok(localEntry.includes("'memory'"), '未找到 local 入口 memory 存储类型定义');
assert.ok(localEntry.includes('config?.database?.type'), '未找到 local 入口 database.type 读取点');
console.log('  ✓ packages/apps/local/src/index.ts 存在 memory 存储类型，告警挂点已核实');

console.log('\n全部检查通过: 定稿方案无阻塞冲突，可直接进入 Stage 1。');
