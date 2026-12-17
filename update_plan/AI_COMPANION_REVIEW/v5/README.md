# AI 群友化 v5 复验

**暂不放行。** v4 原报的 6 个场景均已通过。新用例仍发现普通评价和询问直接触发计费改图，另有两条静音解除后补发旧求图请求的路径。

本次验收针对 `48c7245` 上的未提交工作区，Node.js v26.13.1。以[实施定稿](../../AI_COMPANION_PLAN_FINAL.md)第 3.4、4.2、7.1、9 节为依据。v5 从 `handleUpdate` 进入，使用项目的路由、模型适配器、发送器和内存 SQLite。仅模拟 HTTP 对端。文中配额均由测试库读取，未连接真群，未实际计费。Stage 4 未执行。

## 复跑

在已安装依赖的仓库根目录运行以下命令。完整入口会写入 `v5/results/`，并调用项目自带的 `scripts/run-v4-regression.sh`，后者还会在 `update_plan/` 中保存独立日志。任一检查失败时完整入口返回 1。

```bash
bash update_plan/AI_COMPANION_REVIEW/v5/run.sh
```

仅运行[新增 18 项](tests/acceptance.ts)可使用下列命令。

```bash
node --import tsx update_plan/AI_COMPANION_REVIEW/v5/tests/acceptance.ts
```

## 实测结果

| 检查 | 结果 |
| --- | --- |
| [项目自带的 v4 回归](results/regression.txt) | 8 通过，也包含在全量 Jest 中 |
| [v3 专项](results/v3.txt) | 18 通过 |
| [v4 专项](results/v4.txt) | 18 通过 |
| [v5 专项](results/v5.txt) | 12 通过，6 失败 |
| [Core Jest](results/jest.txt) | 868 通过，5 跳过 |
| [Core 和 local 类型检查](results/summary.txt)、[离线演示](results/demo.txt) | 通过 |

[完整入口](run.sh)共 8 组检查，只有 v5 专项失败。首轮试跑的 SQLite 关闭错误已在测试脚本中处理，脚本显式释放当前适配器遗漏的两条列表查询语句。完整运行打印 `SQLite closed`。未改项目依赖。

## 阻塞一　回复生成图时，评价、否定和询价仍可直接改图

在四个独立群组中关闭主动插话，保持回复改图和绘图渠道启用。每组均直接回复一张已登记的机器人图片。聊天模型固定只回普通文字。

| 回复 | 聊天请求 | 改图请求 | 发图 | 测试图片配额 |
| --- | ---: | ---: | ---: | --- |
| 换成黑白不如原图自然 | 0 | 1 | 1 | 1 committed |
| 去掉背景没必要 | 0 | 1 | 1 | 1 committed |
| 加个水印有啥用 | 0 | 1 | 1 | 1 committed |
| 去掉水印收费不 | 0 | 1 | 1 | 1 committed |

[意图分类器](../../../packages/lib/core/src/telegram/companion/edit-intent.ts#L26)在排除部分提问和评价后，仍将「换成」「去掉」等动词或「个」等量词视作足够的编辑依据。[路由](../../../packages/lib/core/src/telegram/companion/index.ts#L54)随即直接调用[执行器](../../../packages/lib/core/src/telegram/companion/draw-executor.ts#L62)。这四个用例都没有经过聊天模型。

建议只对能确认是修改要求的完整句子直接改图。评价、否定和询问走聊天，歧义时追问。复验时以上四句应零绘图、零图片配额，并保留「再加副墨镜」「把背景换成蓝色」「去掉右下角的水印」的正常编辑。

## 阻塞二　解除静音后处理已取消或静音期间到达的请求

启用长轮询、主动发言和未点名求图，关闭影子模式。测试 Gate 只从收到的候选中选择，返回 `image_request` 和 98 分。主模型模拟同意生成图片。

1. 发送两张图组成的求图相册。100 ms 后在相册收集期间依次执行 `.闭嘴 5` 和 `.说话`。两次状态变更均已生效，解除时相册还没有入流。随后消息 1 被送入 Gate，发生一次 `generations` 和一次 `sendPhoto`。
2. 管理员执行 `.闭嘴 5`，群友随后发送消息 2「谁能画只猫？」。检查数据库确认群仍在静音期。在默认 5 秒防抖结束前执行 `.说话`。随后消息 2 被送入 Gate，也发生一次 `generations` 和一次 `sendPhoto`。

两次都是解除静音后才发图，各计图片 1、主动发言 1。这里按定稿第 7.1 节将静音视为取消已有任务，静音期间的消息仅入流，解除后仅评估新候选。没有观察到静音仍生效时发图。

[静音实现](../../../packages/lib/core/src/telegram/companion/scheduler.ts#L183)只取消已登记的队列和认领，无法覆盖[等待相册收集的更新](../../../packages/lib/core/src/telegram/handler/index.ts#L97)。[入队逻辑](../../../packages/lib/core/src/telegram/companion/scheduler.ts#L115)到[防抖结束](../../../packages/lib/core/src/telegram/companion/scheduler.ts#L148)才检查静音状态，此时可能已经解禁。建议在候选入队前检查静音，并按群保留最近一次静音区间的消息顺序边界。复验要求两组旧消息均不触发 Gate、发图或扣额，解禁后新消息应能正常处理。

## 已确认的修复

v4 原有四句都走聊天，未绘图。相册收集和普通去重等待期间的点名均成功取消旧请求。v5 的乱序外号用例只保留新候选，跨话题测试只向另一话题发图。绘图提交前取消释放预占，提交后返回成功则保留已计费额度，两种情况均未再发图。生成图登记和后续链式编辑正常。
