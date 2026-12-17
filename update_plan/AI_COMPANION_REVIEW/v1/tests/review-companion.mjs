// AI 群友方案 v1 审核配套测试。只读对照本轮草案快照与项目源码。
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { stripTypeScriptTypes } from 'node:module';
import { runInNewContext } from 'node:vm';

const args = process.argv.slice(2);
if (args.includes('--help')) {
  console.log('node review-companion.mjs [项目根目录] [--strict]\n需 Node.js 22.13+。只读审核可信本地项目，--strict 在发现偏差时返回 1。');
  process.exit(0);
}
const archive = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const root = resolve(args.find(x => x !== '--strict') ?? resolve(archive, '../../..'));
const read = file => readFileSync(resolve(root, file), 'utf8').replace(/\r\n/g, '\n');
const telegram = 'packages/lib/core/src/telegram/';
const plan = readFileSync(resolve(archive, 'baseline/AI_COMPANION_PLAN.md'), 'utf8').replace(/\r\n/g, '\n');
const entry = read(telegram + 'handler/index.ts');
const handlers = read(telegram + 'handler/handlers.ts');
const group = read(telegram + 'handler/group.ts');
const polling = read('packages/apps/local/src/telegram.ts');
function line(source, marker) {
  const pos = source.indexOf(marker);
  assert.ok(pos >= 0, `未找到 ${marker}，请复核源码或方案版本`);
  return source.slice(0, pos).split('\n').length;
}
function order(source, ...markers) {
  const lines = markers.map(marker => line(source, marker));
  assert.ok(lines.every((n, i) => !i || n > lines[i - 1]), `顺序已变化，请重新审核 ${markers.join(' → ')}`);
  return lines;
}
console.log('AI 群友方案 v1 | 本地只读审核');
const [record, dispatch] = order(entry, 'recordChatMessage(rawMessage)', 'for (const handler of SHARE_HANDLER)');
const chain = ['WhiteListFilter','BotSenderFilter','GroupMention','OldMessageFilter','CommandHandler','ImageEditHandler','ChatHandler'];
const positions = order(entry, ...chain.map(name => `new ${name}(`));
console.log(`handler/index.ts L${record} 记录原消息，L${dispatch} 开始派发。群聊流需要单独过滤。`);
console.log(chain.map((name, i) => `${name}@${positions[i]}`).join(' → '));
const stop = line(group, "throw new StopMessageHandling('Not mention')");
const dedup = line(handlers, 'if (!ENV.SAFE_MODE)');
console.log(`handler/group.ts L${stop} 未点名即终止。此处启动主动任务会跳过去重，普通消息去重还受 SAFE_MODE 控制（handlers.ts L${dedup}）。`);
console.log(`local/src/telegram.ts L${line(polling, 'setImmediate(async () =>')} 异步派发。并发请求需先预占配额，再等待模型。`);
console.log('建议让 GroupMention 标记候选，完成去重后单独调度并终止，保留命令和回复改图的优先级。');

const pattern = plan.match(/用严格正则提取\s*`([^`]+)`/)?.[1];
assert.ok(pattern, '未找到方案中的 draw 正则，请检查协议是否已变更');
const draw = new RegExp(pattern);
console.log(`AI_COMPANION_PLAN.md L${line(plan, pattern)} | 单独测试文档正则`);
const cases = [
  ['纯生图', '<draw>画一只猫</draw>', true],
  ['有底图', '戴上眼镜\n<draw refs="2041">给猫加墨镜</draw>', true],
  ['代码示例', '```xml\n<draw>猫</draw>\n```', false],
  ['行内引用', '格式为 <draw>猫</draw>，请解释。', false],
  ['多个动作', '<draw>猫</draw>\n<draw>狗</draw>', false],
  ['空引用', '<draw refs=", ,">加墨镜</draw>', false],
  ['半截标签', '<draw>猫', false],
];
let mismatches = 0;
for (const [name, input, expected] of cases) {
  const actual = draw.test(input);
  if (actual !== expected) mismatches++;
  console.log(`${actual === expected ? '符合' : '偏差'} | ${name} | 预期${expected ? '匹配' : '拒绝'}，实际${actual ? '匹配' : '拒绝'}`);
}
console.log(`正则 ${cases.length} 例，${mismatches} 例偏差。`);

// Exercise the repository's actual handler with all imported services replaced locally.
const editText = read(telegram + 'handler/image-edit.ts');
const handlerCode = stripTypeScriptTypes(editText.replace(/^import [^\n]+;$/gm, ''))
  .replace('export class ImageEditHandler', 'class ImageEditHandler');
const requests = [];
const ImageEdit = runInNewContext(handlerCode + '\nImageEditHandler', {
  ENV: { IMAGE_EDIT_ON_REPLY: true },
  isGeneratedImage: async () => true,
  MessageSender: { fromMessage: () => ({
    sendPhoto: async () => ({ ok: true }), getSentMessageIds: () => [202],
    sendPlainText: async text => { throw Error(text); },
  }) },
  withPending: async (_sender, _message, action) => action(),
  extractImageFileID: () => null,
  downloadImageBlob: async () => new Blob(['fixture']),
  loadImageGen: () => ({ request: async prompt => { requests.push(prompt); return 'mock-photo'; } }),
  saveBotReplyGroup: async () => {}, recordGeneratedImage: async () => {}, debugLog: () => {},
});
const context = { SHARE_CONTEXT: { botId: 42 }, USER_CONFIG: { IMAGE_API_BASE: 'mock', IMAGE_API_KEY: 'mock' } };
const editCases = [['再加副墨镜',42,1], ['哈哈哈',42,0], ['这张用的什么模型？',42,0], ['再加副墨镜',99,0]];
let editDiff = 0;
console.log(`handler/image-edit.ts L${line(editText, 'await imageAgent.request(')} | 真实处理器，模拟已登记图片和外部接口`);
for (const [text, fromId, expected] of editCases) {
  const start = requests.length;
  const message = { text, chat: { id: -100, type: 'supergroup' }, message_id: 201,
    reply_to_message: { message_id: 200, from: { id: fromId }, photo: [{ file_id: 'fixture' }] } };
  await new ImageEdit().handle(message, context);
  const count = requests.length - start;
  if (count !== expected) editDiff++;
  console.log(`${count === expected ? '符合' : '偏差'} | 回复${fromId === 42 ? '本 bot' : '他人'}图片「${text}」 | 预期 ${expected} 次，模拟改图调用 ${count} 次`);
}
console.log(`按仅明确改图才执行的建议规则，${editCases.length} 例中 ${editDiff} 例偏差。未联网，未发送消息或生成图片。`);
const cache = read(telegram + 'chat/reply-thread.ts');
const sender = read(telegram + 'sender/index.ts');
console.log(`chat/reply-thread.ts L${line(cache, 'return `${message.chat.id}`;')} 缓存键只有 chat.id。sender/index.ts L${line(sender, 'context.message_thread_id')} 发送支持话题。`);
console.log('建议按 bot、群和话题隔离上下文与图片引用。群配额跨话题共享，回复改图也要计入。');
if ((mismatches || editDiff) && args.includes('--strict')) process.exitCode = 1;
