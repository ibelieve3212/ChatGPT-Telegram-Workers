#!/usr/bin/env node
// 核对本轮修过的 bug 是否真的在代码里(而不是只在提交信息里)。
// 每个检查项: 名称 + 文件 + 必须存在的模式 + 必须不存在的模式(可选)。
//
//   node scripts/verify-fixes.mjs
//
// 退出码 0 = 全部通过, 1 = 有未通过项。

import { readFileSync } from 'node:fs';

const CHECKS = [
    {
        id: 1,
        name: 'interpolate: 同类型嵌套用标签扫描而非非贪婪正则',
        file: 'packages/lib/plugins/src/interpolate.ts',
        must: ['findClosing', 'scanTags', 'TAG_RE'],
        mustNot: ['INTERPOLATE_LOOP_REGEXP', 'INTERPOLATE_CONDITION_REGEXP'],
    },
    {
        id: 2,
        name: 'interpolate: 循环内 formatter 生效(闭包透传)',
        file: 'packages/lib/plugins/src/interpolate.ts',
        // 重写后不再递归调用 interpolate, 而是 renderRange 闭包;
        // formatter 通过 format() 在任意层级生效。
        must: ['const format = (value: any)', 'if (formatter) {'],
        custom: (src) => {
            // format() 里必须用到 formatter, 且 renderRange 里对变量调用了 format()
            const usesFormatter = /const format = \(value: any\)[\s\S]{0,400}?if \(formatter\)/.test(src);
            const varUsesFormat = /out \+= value === undefined \? `\{\{\$\{tag\.expr\}\}\}` : format\(value\)/.test(src);
            return usesFormatter && varUsesFormat;
        },
        customHint: 'format() 需在 formatter 存在时调用它, 且变量插值必须走 format()',
    },
    {
        id: 3,
        name: 'interpolate: 对象值序列化成 JSON 而非 [object Object]',
        file: 'packages/lib/plugins/src/interpolate.ts',
        must: ['JSON.stringify(value)'],
    },
    {
        id: 4,
        name: 'img: 底图逐张兜住, 不因一张失败整单失败',
        file: 'packages/lib/core/src/telegram/command/system.ts',
        must: ['底图下载失败, 请重试或换一张图', 'downloaded.filter'],
        mustNot: ['const blobs = await Promise.all(fileIds.map(fileId => downloadImageBlob'],
    },
    {
        id: 5,
        name: 'img: ImageEditHandler 同样逐张兜住',
        file: 'packages/lib/core/src/telegram/handler/image-edit.ts',
        must: ['downloaded.filter'],
    },
    {
        id: 6,
        name: 'config: 旧变量迁移按"用户是否显式配置"判断',
        file: 'packages/lib/core/src/config/env.ts',
        must: ['hasNew', "hasNew('OPENAI_API_BASE')", "hasNew('OPENAI_CHAT_MODEL')"],
        mustNot: ['!this.USER_CONFIG.OPENAI_API_BASE)'],
    },
    {
        id: 7,
        name: 'polling: 429 无 Retry-After 也退避',
        file: 'packages/lib/core/src/telegram/polling.ts',
        must: ['DEFAULT_RATE_LIMIT_WAIT_MS', 'decidePollingAction'],
    },
    {
        id: 8,
        name: 'polling: apps/local 改用 decidePollingAction',
        file: 'packages/apps/local/src/telegram.ts',
        must: ['decidePollingAction', "decision.action === 'continue'"],
        mustNot: ['if (retryAfter) {'],
    },
    {
        id: 9,
        name: 'openai: 生图用独立超时预算',
        file: 'packages/lib/core/src/agent/request.ts',
        must: ['IMAGE_GEN_MIN_TIMEOUT_MS', 'getImageGenerationTimeoutMs'],
    },
    {
        id: 10,
        name: 'openai: Dalle 使用生图预算且钳到正数',
        file: 'packages/lib/core/src/agent/openai.ts',
        must: ['Math.max(1_000, getImageGenerationTimeoutMs())'],
    },
    {
        id: 11,
        name: 'agent/utils: data URI 拆出 payload',
        file: 'packages/lib/core/src/agent/utils.ts',
        must: ["imageData.startsWith('data:')", "split(';base64,')"],
    },
    {
        id: 12,
        name: 'command: 菜单命令名去掉斜杠并校验格式',
        file: 'packages/lib/core/src/telegram/command/index.ts',
        must: ['toTelegramCommandName', '/^[a-z0-9_]{1,32}$/'],
    },
    {
        id: 13,
        name: 'resp: makeResponse200 用 Headers 拷贝而非展开',
        file: 'packages/lib/core/src/utils/resp/index.ts',
        must: ['new Headers(resp.headers)'],
        // 不能简单搜 '...resp.headers' —— 注释里也提到了它。
        // 改为: 展开语法不能出现在 headers: { ... } 对象字面量里。
        custom: (src) => {
            const code = src.split('\n').filter(line => !line.trim().startsWith('//')).join('\n');
            return !/headers:\s*\{[^}]*\.\.\.resp\.headers/.test(code);
        },
        customHint: 'headers 对象字面量里不能出现 ...resp.headers',
    },
    {
        id: 14,
        name: 'callback: 非法 callback_data 抛可读错误',
        file: 'packages/lib/core/src/telegram/callback_query/system.ts',
        must: ['invalid callback data'],
    },
    {
        id: 15,
        name: 'cache: 先写入再 trim',
        file: 'packages/lib/core/src/utils/cache/index.ts',
        must: ['this.trim();'],
        // set 里必须先赋值后 trim
        custom: (src) => {
            const setBody = src.slice(src.indexOf('set(key'), src.indexOf('get(key'));
            const assignAt = setBody.indexOf('this.cache[key] =');
            const trimAt = setBody.indexOf('this.trim()');
            return assignAt >= 0 && trimAt > assignAt;
        },
        customHint: 'set() 里 this.cache[key] 赋值必须出现在 this.trim() 之前',
    },
    {
        id: 16,
        name: 'cache: 用无原型对象防键名污染',
        file: 'packages/lib/core/src/utils/cache/index.ts',
        must: ['Object.create(null)'],
    },
    {
        id: 17,
        name: 'chat: 短输入不回溯祖先轮',
        file: 'packages/lib/core/src/agent/chat.ts',
        must: ['maxDepth', 'shallow'],
    },
    {
        id: 18,
        name: 'chat: 相册同组成员补进讨论串 + 图片编号',
        file: 'packages/lib/core/src/telegram/chat/index.ts',
        must: ['expandThreadWithAlbums', 'imagePlaceholder', 'imageFileIds.indexOf(fileId)'],
    },
    {
        id: 19,
        name: 'chat: 相册缓存合并为单条记录',
        file: 'packages/lib/core/src/telegram/chat/media-group.ts',
        must: ['MediaGroupEntry'],
        mustNot: ['mediaGroupImageCache', 'mediaGroupMessageCache'],
    },
    {
        id: 20,
        name: 'chat: bot 自己的图不发给模型',
        file: 'packages/lib/core/src/telegram/chat/index.ts',
        must: ['own.size > 0', 'fileIds = fileIds.filter'],
    },
];

let pass = 0;
let fail = 0;
const failures = [];

for (const check of CHECKS) {
    let src;
    try {
        src = readFileSync(check.file, 'utf8');
    } catch {
        fail += 1;
        failures.push(`#${check.id} ${check.name}\n    文件不存在: ${check.file}`);
        continue;
    }

    const missing = (check.must ?? []).filter(pattern => !src.includes(pattern));
    const present = (check.mustNot ?? []).filter(pattern => src.includes(pattern));
    const customFailed = check.custom && !check.custom(src);

    if (missing.length === 0 && present.length === 0 && !customFailed) {
        pass += 1;
        console.log(`  ✓ #${String(check.id).padStart(2)} ${check.name}`);
        continue;
    }

    fail += 1;
    const lines = [`  ✗ #${String(check.id).padStart(2)} ${check.name}`];
    if (missing.length > 0) {
        lines.push(`      缺少: ${missing.join(' | ')}`);
    }
    if (present.length > 0) {
        lines.push(`      仍存在(应删除): ${present.join(' | ')}`);
    }
    if (customFailed) {
        lines.push(`      ${check.customHint}`);
    }
    lines.push(`      文件: ${check.file}`);
    console.log(lines.join('\n'));
    failures.push(lines.join('\n'));
}

console.log(`\n结果: ${pass} 通过 / ${fail} 失败 / 共 ${CHECKS.length} 项`);
if (fail > 0) {
    console.log('\n未通过明细:');
    for (const f of failures) {
        console.log(f);
    }
    process.exit(1);
}
