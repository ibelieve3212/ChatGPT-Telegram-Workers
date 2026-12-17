# AI 群友化 Stage 1–3 实施验收

**暂不放行。** 本轮复现三个会影响实际群聊的缺陷。普通提问可误触付费改图，先到的求图消息可在点名后重新入队，静音确认后仍可发出主动回复。

验收对象为基于 `48c7245` 的当前工作区，包含未跟踪的群友模块和测试。依据 [实施定稿](../../AI_COMPANION_PLAN_FINAL.md) 第 3、4、5、7、9 节。使用 Node.js v26.13.1 和本地部署依赖的 SQLite 适配器。专项用例从 `handleUpdate` 进入，使用真实路由、模型适配器、发送器及数据库，在 `fetch` 边界模拟 Telegram 和模型响应。没有调用外部服务、实际扣费或执行 Stage 4。

## 阻塞项

### 1. 回复生成图的提问和评价被当成付费改图

在启用群友模式、已配置图片渠道并开启回复改图的群，直接回复已登记的 bot 图片。三个独立用例「加了什么滤镜？」「加了滤镜之后更有感觉了」「修改后的效果真棒！」各触发一次 `images/edits` 和 `sendPhoto`，均未调用聊天模型。各自的 SQLite 生图记录均为 `committed`，消耗 1 个测试额度。主动插话开关处于关闭状态，故该问题同样影响仅启用被动回答的群。

`packages/lib/core/src/telegram/companion/edit-intent.ts:15` 接受以「加」「修改」等开头的陈述句。`companion/index.ts:48–55` 将其直接送往执行器，`companion/draw-executor.ts:62–83` 复用相同判断。违反定稿第 3.4 节。应仅允许明确修改请求进入执行器，评价和提问走 `chat`，有歧义时先追问。复验时这三句应零绘图、零图片配额，同时保留「再加副墨镜」的图生图行为。

### 2. 点名未能取消仍在认领的早先求图消息

启用主动插话和未点名求图，关闭影子模式。让第一条「谁能画一只猫？」在写入 KV 认领记录时等待，随后同话题发送「@mybot 不用画了」。被动回复已完成后再让第一次认领返回。模拟 Gate 高分批准、主模型提议绘图时，旧请求仍触发 `generations` 和 `sendPhoto`，扣了 1 个生图额度和 1 次主动发言。

`packages/apps/local/src/telegram.ts:46` 并发派发。`packages/lib/core/src/telegram/companion/index.ts:31–33,41` 在异步认领完成后才入队，`companion/scheduler.ts:47–55` 只取消已存在的队列。违反定稿第 3.3、4.2 节。应记录话题最近一次被动触发的顺序，在认领返回、扣费和发送前拒绝更旧的候选。

### 3. Telegram 限流重试可在管理员静音后发言

主动文本第一次发送收到 HTTP 429，`retry_after=1`。等待期间管理员执行 `.闭嘴 5`，收到静音确认。随后旧主动回复仍送达，状态同时显示静音生效和主动发言计数增加 1。

`packages/lib/core/src/telegram/companion/reply.ts:96–102` 在进入发送器前检查取消状态，`telegram/sender/index.ts:141–148` 等待后直接重发。违反定稿第 7.1 节。应将任务有效性检查传到实际发送处，重试、降级和后续分段发送前都要复检。复验时不应有第二次主动发送，也不应扣发言额度。

## 其他检查

- Core、local 类型检查和 `scripts/companion-demo.ts` 通过。
- [Core Jest 输出](results/jest.txt) 共 848 项通过、5 项跳过、1 项失败。现有 `acceptance.check.test.ts:40` 的测试替身返回 `messages`，`agent/chat.ts:149,162` 需要 `responses`。单独使用实际 OpenAI 响应转换器复测，未启用群正常回复「懂了」。此失败按测试数据问题记录，不计入阻塞项。
- [专项验收输出](results/acceptance.txt) 共 18 项，13 项通过，5 项失败。通过项包括话题文本及图片隔离、发送失败时保留已计费图片额度且不回写、跨话题并发仅占用最后一个额度、影子模式仅计 Gate、未点名求图和自主配图开关独立，以及两个独立进程间 SQLite 配额、相册去重与静音状态保留。前述三类阻塞分别对应原始输出第 8–10、65、55 行。

## 本地复跑

从项目根目录执行。专项脚本在自身目录创建独立 SQLite 测试库，两个子进程结束后清理。任一用例失败时退出码为 1。

```bash
./node_modules/.bin/tsc -p packages/lib/core --noEmit --composite false --incremental false
./node_modules/.bin/tsc -p packages/apps/local --noEmit --composite false --incremental false
./node_modules/.bin/tsx scripts/companion-demo.ts
(cd packages/lib/core && ./node_modules/.bin/jest --runInBand --silent --ci --no-color)
node --import tsx update_plan/AI_COMPANION_REVIEW/v3/tests/acceptance.ts
```
