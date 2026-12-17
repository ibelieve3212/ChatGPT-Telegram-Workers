// v2 设计复核，仅读取本轮快照和可信的本地 dedup.ts。
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

if (process.argv.includes('--help')) {
  console.log('node review-companion.mjs [项目根目录]  需要 Node.js 22.13+，仅加载可信源码');
  process.exit(0);
}
const archive = fileURLToPath(new URL('../', import.meta.url));
const root = resolve(process.argv[2] ?? resolve(archive, '../../..'));
const read = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const plan = read(resolve(archive, 'baseline/AI_COMPANION_PLAN_v2.md')).split('\n');
const locate = text => {
  const i = plan.findIndex(line => line.includes(text));
  assert.ok(i >= 0, `请复核快照中的规则 ${text}`);
  return i + 1;
};
const source = read(resolve(root, 'packages/lib/core/src/telegram/handler/dedup.ts'));
const script = stripTypeScriptTypes(source.replace(/^import [^\n]+;$/gm, ''))
  .replace('export async function claimMessage', 'async function claimMessage') + '\nclaimMessage';
const load = db => runInNewContext(script, { ENV: { SAFE_MODE: false, DATABASE: db } });
console.log('v2 | 真实 claimMessage + 内存模拟 KV，单进程，SAFE_MODE=false');
const store = new Map();
const db = { get: async key => store.get(key), put: async (key, value) => store.set(key, value) };
const claim = load(db);
for (const suffix of ['msg:123', 'album:abc']) {
  const key = `companion-proactive:42:-100:${suffix}`;
  const accepted = (await Promise.all(Array.from({length: 20}, () => claim(key, undefined, undefined, true)))).filter(Boolean).length;
  assert.equal(accepted, 1);
  const replay = await load(db)(key, undefined, undefined, true);
  assert.equal(replay, false);
  console.log(`${suffix} | 20 次并发强制认领，成功 ${accepted} 次，重建模块后复用同一 KV 重投被拒`);
}
const normal = await Promise.all([claim('control'), claim('control')]);
assert.deepEqual(normal, [true, true]);
console.log('对照组 | 省略 force 时，两次普通认领均通过');
const failing = load({ get: async () => undefined, put: async () => { throw Error('write failed'); } });
await assert.rejects(failing('failure', undefined, undefined, true), /write failed/);
console.log('写入异常 | 强制认领抛错，调用方应停止调度');

// 手工转写 §7 和 §4.2 的组合规则。此处没有调用尚未实现的路由或模型。
const executor = locate('若触发来源为主动插话：额外要求 `GROUP_AUTO_IMAGE_PROACTIVE_ENABLE === true`');
const gate = locate('若 scene === "image_request" 且未开放未点名求图');
const rollout = locate('按需开启 `GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE=true`');
console.log(`v2 | 设计推演，Gate L${gate} + 执行器 L${executor} 对照灰度 L${rollout}`);
console.log('假设未点名求图也走主动调度，非影子模式，其他门槛均满足');
let differences = 0;
for (const requested of [false, true]) {
  for (const meme of [false, true]) {
    const allowed = requested && meme;
    if (allowed !== requested) differences++;
    console.log(`未点名求图=${Number(requested)} 自主配图=${Number(meme)} | 泛泛求图按两层合并=${Number(allowed)} 按独立开关=${Number(requested)}`);
  }
}
console.log(`4 组配置中有 ${differences} 组语义差异。未运行未实现的 v2 业务功能，未联网。`);
