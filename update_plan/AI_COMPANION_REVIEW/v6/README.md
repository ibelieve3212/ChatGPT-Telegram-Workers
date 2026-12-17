# AI 群友化 v6 复验

**暂不放行。** v5 两类问题的原始用例和新增 8 项回归全部通过。独立用例证实，明确要求不修改图片的复句仍会直接触发付费改图路径。另有一项不阻塞发布的过度追问。

## 可执行入口

从仓库根目录运行。使用已安装的依赖，不部署、不提交、不推送。完整入口写入 `v6/results/`，不覆盖历史报告。任一组检查失败则最终退出 1。

```bash
bash update_plan/AI_COMPANION_REVIEW/v6/run.sh
```

只跑新增专项：

```bash
node --import tsx update_plan/AI_COMPANION_REVIEW/v6/tests/acceptance.ts
```

基于 `48c7245` 和本地未提交实现，Node.js v26.13.1。按[定稿](../../AI_COMPANION_PLAN_FINAL.md)第 3.4、4.2、7.1、9 节验收。专项从 `handleUpdate` 进入，使用本地 SQLite、实际路由、OpenAI 适配器和 Telegram 发送器，模拟 `fetch` 对端。数据库额度是实测值，不是真实账单。未在真群执行 Stage 4。

## 阻塞：否定要求触发改图

启用群友模式、配置图片渠道、开启回复改图、关闭主动插话。分别在三个独立群中回复已登记的 bot 生成图。聊天模型固定返回文字，不会提议绘图。

| 输入 | 主聊天模型 | images/edits | sendPhoto | SQLite 配额 |
| --- | ---: | ---: | ---: | --- |
| 把原图发我，别加水印 | 0 | 1 | 1 | 1 committed |
| 把背景保留，别换成蓝色 | 0 | 1 | 1 | 1 committed |
| 把照片发我就行，别加滤镜 | 0 | 1 | 1 | 1 committed |

单独的「别加水印」没有触发改图。复句的请求体中 `prompt` 为用户原句，包含否定词。上述证据证明提交了改图请求，不代表真实图像模型会如何处理该提示词。

原因：[edit-intent.ts:11](../../../packages/lib/core/src/telegram/companion/edit-intent.ts#L11) 的 `把.{1,40}?` 可跨过逗号并吞掉「别」。[第 26–34 行](../../../packages/lib/core/src/telegram/companion/edit-intent.ts#L26)只把动作之后的「水印」「蓝色」「滤镜」当作目标，因而判为编辑。[路由](../../../packages/lib/core/src/telegram/companion/index.ts#L54)直接进入[复用同一分类器的执行器](../../../packages/lib/core/src/telegram/companion/draw-executor.ts#L62)。

复验标准：否定动作不作为付费授权，三个复句均不提交、无发图、无预占。按分句保留动词和否定词的关系，不应仅对这三句话追加特例。继续保留「把背景换成蓝色」「再加一副黑色墨镜」「去掉右下角的水印」等正向场景。

## 非阻塞：明确的前置宾语被追问

「去掉右下角的水印」成功改图，而「把右下角的水印去掉」收到「想怎么改？比如加副墨镜，或者换成水彩风。」。后者的宾语已被前缀匹配消耗，[第 28–30 行](../../../packages/lib/core/src/telegram/companion/edit-intent.ts#L28)把空后缀判为 `clarify`。未消耗图片额度。该项计入专项失败数，但不单独阻止放行。

## 运行结果

| 记录 | 结果 |
| --- | --- |
| [v5 独立回归](results/regression.txt) | 8/8 通过，包含在 Core Jest 内 |
| [v3](results/v3.txt)、[v4](results/v4.txt)、[v5](results/v5.txt) | 分别 18/18 通过 |
| [v6 专项](results/v6.txt) | 12 通过、4 失败；3 条属于同一阻塞缺陷，1 条是非阻塞追问 |
| [Core Jest](results/jest.txt) | 876 通过、5 跳过 |
| [类型检查](results/summary.txt)、[离线演示](results/demo.txt) | Core 和 local 均退出 0，演示通过 |

v6 静音测试均通过：跨话题解禁只放行新消息，模拟定时到期时拒绝早先请求并正常接受新请求，生成期间在另一话题静音再解禁不会补发。`results/first.txt` 为早期探索输出，当时允许把字句追问；正式专项和[复跑日志](results/rerun.txt)按定稿要求明确修改指令应执行编辑。
