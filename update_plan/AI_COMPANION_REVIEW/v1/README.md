# AI 群友改造 v1｜审核后结果与相关测试内容

[返回版本索引](../README.md) · 首轮审核 · 源码提交 `48c7245`

**建议先修订触发规则和配额设计，再开放群聊自动生图。** 本轮仅归档评审资料与测试，未修改业务代码。

| 资料 | 用途 |
| --- | --- |
| [审核后改进方案](AI_COMPANION_PLAN_REVIEWED.md) | 修订决策、建议参数、开发顺序和验收条件 |
| [原草案快照](baseline/AI_COMPANION_PLAN.md) | 首轮送审材料，工作草案文件名为 `AI_COMPANION_PLAN_v1.md` |
| [审核测试脚本](tests/review-companion.mjs) | 7 个动作正则用例、4 个回复改图用例及源码位置检查 |
| [首次运行输出](results/review-companion-output.txt) | 迁移前原始标准输出 |
| [归档后复跑输出](results/rerun.txt) | 首行带审核版本号 v1，其余输出可与首次记录逐字节比较 |

## 复跑方法

在项目根目录执行（实测 Node.js `v26.13.1`，不需要安装依赖或填写密钥）：

```powershell
node --check ./update_plan/AI_COMPANION_REVIEW/v1/tests/review-companion.mjs
node ./update_plan/AI_COMPANION_REVIEW/v1/tests/review-companion.mjs
```

加上 `--strict` 后，发现行为偏差时返回 1。普通模式返回 0 表示执行完成，**不代表全部符合预期**。Node 可能在标准错误中提示 `stripTypeScriptTypes` 为实验特性，输出文件只记录标准输出。

脚本固定读取 v1 原草案快照，默认从项目根目录读取当前源码。要复现历史结果，请传入提交 `48c7245` 对应的源码目录。单独移动本目录时可传根目录，例如 `node ./tests/review-companion.mjs E:/Workspace/projects/ChatGPT-Telegram-Workers`。只对可信源码运行；脚本会执行去除导入并替换外部依赖的 `ImageEditHandler`。源码结构变更可能需要更新定位标记和模拟依赖。

## 如何解读 11 个用例

- **正则：7 例，4 例偏差。** 只测试草案的表达式能否匹配，不代表现有 bot 已经执行了这些动作。半截标签未匹配也不等于已清理发送内容。
- **回复改图：4 例，2 例偏差。** 在开启回复改图、图片已登记、渠道已配置的模拟条件下，按“只有明确要求才改图”评判。模拟请求次数不等于真实账单。
- 中间件顺序、缓存键、异步派发属于源码检查，不计入 11 例。未执行 Telegram 联调、真实生图、并发压测或全项目回归。后续验收项见修订版。
