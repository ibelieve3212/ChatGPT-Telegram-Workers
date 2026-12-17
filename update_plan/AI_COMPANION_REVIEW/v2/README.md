# v2 审核与配套测试

**设计放行，进入 Stage 1。** [审核报告](AI_COMPANION_PLAN_REVIEWED.md)记录与 v1 的差异和三个实施注意点。

[版本索引](../README.md) · [v2 送审快照](baseline/AI_COMPANION_PLAN_v2.md) · [测试脚本](tests/review-companion.mjs) · [标准输出](results/review-companion-output.txt)

## 复跑

在项目根目录执行。审核基准为 `48c7245`，实测 Node.js `v26.13.1`，不需要密钥或第三方依赖。

```powershell
node --check ./update_plan/AI_COMPANION_REVIEW/v2/tests/review-companion.mjs
node ./update_plan/AI_COMPANION_REVIEW/v2/tests/review-companion.mjs
```

脚本默认读取当前项目源码，可传入可信项目根目录复核历史提交。它只读取本轮文档快照。`stripTypeScriptTypes` 可能向标准错误输出实验性 API 提示。

- **源码实测**使用 `handler/dedup.ts` 的真实函数，以内存 KV 代替外部存储。在 `SAFE_MODE=false` 下，对消息和相册各发起 20 次强制认领，分别只成功 1 次。重建模块时仍使用同一 KV。另测普通认领对照组与写入异常。
- **规则推演**手工转写文档中两层开关的判断条件。假定未点名求图走主动调度，四组配置有一组与独立开启目标不同。脚本会显示该差异，退出码 0 仅表示去重断言和文档定位通过。实际开关行为待路由实现后验证。
