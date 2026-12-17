# AI 群友化 v4 实施复验

**暂不放行。** 依据[定稿](../../AI_COMPANION_PLAN_FINAL.md)第 3.3、3.4、4.2、7.1 和 9 节，v3 的 18 项原始场景全部通过。新增的 18 项中有 6 项失败，归为两类阻塞问题。两类问题都能导致无意发起计费绘图。

验收基于 `48c7245` 和工作区内尚未提交的实现，使用 Node.js v26.13.1。专项用例从 `handleUpdate` 进入，经过实际中间件、模型适配器、发送器和 SQLite。在 `fetch` 边界模拟 Telegram 和模型服务。v4 使用内存 SQLite，v3 另以独立进程打开同一 SQLite 文件验证重启。测试额度来自数据库实际读数。未连接真群，未产生真实绘图费用，未执行 Stage 4。

## 阻塞 1　普通提问和评价直接触发改图

群友模式开启、已配置绘图渠道、`IMAGE_EDIT_ON_REPLY=true`、主动插话关闭。分别在四个群直接回复已登记的 bot 生成图。测试中的聊天模型固定返回普通文字。

| 回复 | 聊天请求 | `images/edits` | `sendPhoto` | 图片配额 |
| --- | ---: | ---: | ---: | --- |
| 加上滤镜反而显得很假 | 0 | 1 | 1 | 1 committed |
| 加上水印要多久 | 0 | 1 | 1 | 1 committed |
| 加上滤镜会不会失真 | 0 | 1 | 1 | 1 committed |
| 修改这张图花多长时间 | 0 | 1 | 1 | 1 committed |

[分类器](../../../packages/lib/core/src/telegram/companion/edit-intent.ts#L14)排除了一些疑问和描述后，仍将动作词开头且后面有内容的句子直接判作 `edit`。[路由](../../../packages/lib/core/src/telegram/companion/index.ts#L52)据此跳过聊天模型，[执行器](../../../packages/lib/core/src/telegram/companion/draw-executor.ts#L62)复用相同分类，四次均直接进入绘图。

修复应要求明确的修改指令。时长、后果询问和评价走聊天，意图不明时追问。复验要求四句都零绘图、零配额，同时保留「再加副墨镜」「换成水彩风」各编辑一次、「改一下」追问、「哈哈哈」静默。

## 阻塞 2　更早的消息可在点名取消后重新进入主动队列

启用 polling、主动插话、未点名求图和 `SAFE_MODE`，关闭影子模式。先发送「谁能画一只猫？」一类的请求，同话题随后发「@mybot 不用画了」。被动模型返回「好的，不画了」。测试让 Gate 在收到旧候选时给 `image_request` 打 98 分，主模型随后提议画猫，检验程序能否独立阻止过期任务。

| 先到的更新停留位置 | 触发方式 | 被动回复完成后实测 |
| --- | --- | --- |
| [相册收集](../../../packages/lib/core/src/telegram/handler/index.ts#L97) | 同一相册两条更新并发，100 ms 后点名。在默认 1500 ms 收集期内完成被动回复，无额外存储延时 | 旧请求仍调用 Gate、主模型、`generations`、`sendPhoto`，图片和发言各计 1 |
| [普通去重](../../../packages/lib/core/src/telegram/handler/handlers.ts#L221) | 只暂停第一条消息的 `processed:` 写入，待点名回复完成后恢复 | 同样绘图、发图，图片和发言各计 1 |
| [主动候选认领](../../../packages/lib/core/src/telegram/companion/index.ts#L30) | v3 暂停 `companion-proactive:` 写入 | 正常取消，只有被动回复，图片和发言均为 0 |

[取消逻辑](../../../packages/lib/core/src/telegram/companion/scheduler.ts#L64)只处理已登记的认领和队列。前两处等待发生在 `beginCandidateClaim` 之前，因此点名时没有可取消对象。相册用例在被动回复结束时读到话题内仅有消息 3 和 bot 的回复，早先的相册尚未入流。

修复建议按 bot、群和话题记录最近一次被动触发的消息顺序，用 Telegram 消息顺序识别更早的候选，在入队、绘图及发送前复检。复验应保留被动回复，旧请求零绘图、零发图、零配额，后续新消息和其他话题仍可正常调度。

## 其他检查

- [v3 复跑](results/v3.txt) 18/18 通过，包括三条旧误判、主动认领时点名、429 重试时静音、跨话题配额竞争、影子模式预算、跨进程持久化。
- [v4 专项](results/v4.txt) 12 通过、6 失败。通过项覆盖 429 重试时点名、主动关闭时入流和去重、命令隔离和配额合池、非 polling 降级、底图失败释放、上游超时标为 `uncertain` 且重投不重复绘图。日志中 `getFile returned no file path` 为底图下载失败用例的预期模拟错误。
- [Core Jest](results/jest.txt) 860 通过、5 跳过。Core 和 local 类型检查均返回 0，[离线演示](results/demo.txt)通过。类型检查成功时输出文件为空，退出码见[汇总](results/summary.txt)。

## 复跑

在已安装工作区依赖的仓库根目录运行。入口逐项执行并覆盖 `v4/results/` 中的本轮日志，任何一项失败最终退出码为 1。不会修改 v3 的脚本和历史报告。

```bash
bash update_plan/AI_COMPANION_REVIEW/v4/run.sh
```

单独复现新增用例可直接运行[专项脚本](tests/acceptance.ts)。

```bash
node --import tsx update_plan/AI_COMPANION_REVIEW/v4/tests/acceptance.ts
```
