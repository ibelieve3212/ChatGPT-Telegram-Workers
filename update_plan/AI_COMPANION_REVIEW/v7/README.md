# AI 群友化 v7 复验

**放行 Stage 1–3，可进入 Stage 4 影子灰度。** 本轮未复现 v6 的阻塞项和非阻塞项，未发现新的阻塞性缺陷。依据[实施定稿](../../AI_COMPANION_PLAN_FINAL.md)第 3.4、4.2、5、7 和 9 节，验收对象为 `48c7245` 上的当前工作区（含未提交实现），Node.js v26.13.1。

## v6 问题复验

- 否定句误触改图：在[两次](results/v6-rerun.txt)[原版专项](results/v6.txt)中，「把原图发我，别加水印」「把背景保留，别换成蓝色」「把照片发我就行，别加滤镜」分别走一次聊天，均零改图、零发图、零图片配额。分类器[按分句检查动词前的内容](../../../packages/lib/core/src/telegram/companion/edit-intent.ts#L29)，不再用任意文本跨句匹配。
- 前置宾语误追问：「把右下角的水印去掉」与「去掉右下角的水印」均一次改图、一次发图、一次 `committed`，不再追问。前置宾语[仅在支持的动作和目标下生效](../../../packages/lib/core/src/telegram/companion/edit-intent.ts#L41)。

## 本轮结果

| 检查 | 结果 |
| --- | --- |
| [v3](results/v3.txt)、[v4](results/v4.txt)、[v5](results/v5.txt) 历史专项 | 各 18/18 |
| [v6](results/v6.txt) 历史专项 | 16/16 |
| [v7](results/v7.txt) 新增专项 | 20/20 |
| [Core Jest](results/jest.txt) | 893 通过，5 跳过，0 失败 |
| [Core、local 类型检查](results/summary.txt) | 均退出 0 |
| [离线演示](results/demo.txt) | 通过 |

[一键入口](run.sh)共 9 组检查、0 组失败。v3 至 v7 专项合计 90/90，不重复计算单独复跑。v7 从 `handleUpdate` 进入，使用独立内存 KV，v6 等原版专项使用 SQLite。在 HTTP 边界模拟 Telegram 及模型响应，未在真群发言、产生实际绘图费用或执行部署。

[新增用例](tests/acceptance.ts)覆盖不同断句、无标点否定、时长及画质询问、明确编辑、双图 caption、模糊追问、表情静默、模型提出不应执行的绘图、关闭相关开关、两个 SAFE_MODE 状态下的并发重投。关闭总生图开关、关闭 SAFE_MODE 后收到重复请求时，日志可出现 `passive reply failed`；已核对前者零绘图，后者只编辑一次，未发生额外发图或扣额。

## 复跑

在已安装依赖的仓库根目录执行，结果留在 `v7/results/`，不覆写 v3–v6 验收档案。

```bash
bash update_plan/AI_COMPANION_REVIEW/v7/run.sh
```

仅运行本轮新增用例：

```bash
node --import tsx update_plan/AI_COMPANION_REVIEW/v7/tests/acceptance.ts
```

Stage 4 尚未执行。开始灰度时按定稿先保持 `GROUP_PROACTIVE_DRY_RUN=true`，只观察 Gate 的次数、token 和场景，不直接放开主动发图。
