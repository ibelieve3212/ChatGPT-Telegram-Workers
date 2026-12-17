# 最终整体验收 v8

验收对象为当前 Git 暂存区的 43 个文件，暂存树：`6c42dd3c06515aaba1d9dfbac4c6e37e44fb230d`。验收在隔离副本执行，未使用真实 Telegram、真实模型、真实 Docker 主机或付费绘图接口。

## 发布门禁

| 项目 | 结果 |
| --- | --- |
| Node 20.20.2 + pnpm 12.29.0 干净安装 | 通过，889 个依赖复用本地缓存，`--frozen-lockfile` 成功 |
| `pnpm run test` | 通过：Core 904 通过、5 跳过；Plugins 21 通过、2 跳过；SQLite 8/8 |
| `pnpm run build` | 通过：Core、Workers、Local 全部构建；Local `dist/index.js` 359.47 kB |
| `pnpm run version` + `pnpm run build:dist` | 通过；dist 语法检查通过 |
| Local 生产包安装 | 通过：`cloudflare-worker-adapter@1.3.9`、`sqlite3@5.1.7`，SQLite 3.44.2 |
| Docker 构建上下文过滤后 Local 构建 | 通过；排除了 data、update_plan、root scripts、dist 等本地文件 |
| `git diff --cached --check` | 通过 |
| Docker 镜像实际构建 | 当前 Windows 环境无 Docker，未执行 |
| 真 Telegram 群灰度 Stage 4 | 未执行；需发布后由运营环境执行 |

## AI 群友专项

Node 20 下使用 Core `tsconfig.json` 显式加载源码别名后：

- v3：18/18
- v4：18/18
- v5：18/18
- v6：16/16
- v7：20/20
- 合计：90/90
- 管理员、群主、群管理员、匿名管理员和普通成员权限组合：30/30
- 离线演示：通过
- v4 回归脚本：8/8

验收只模拟 Telegram 和模型 HTTP 边界，没有向外部服务发请求。

## SQLite 生产包冒烟

使用编译后的 `packages/apps/local/dist/index.js` 和生产 `package-docker.json`，在 Node 20 上执行：

- 导入 10001 条旧 local JSON 记录，跳过 1 条过期记录；所有有效值、类型、绝对过期时间、历史、模型配置、永久静音和额度记录均保留。
- 第二次离线初始化识别 `ctg_migrations/local-v1`，跳过旧 JSON，不重复导入；旧 JSON 字节内容保持不变。
- `PRAGMA integrity_check` 返回 `ok`，journal 模式为 `delete`，迁移标记存在。
- 注册的 5 分钟清理回调在模拟时间前进 360 秒后执行，清掉过期记录；有效记录仍在。
- 生产轮询入口用完全离线的 Telegram fixture 验证 `.群友状态`、`.闭嘴`、`.说话`、`.闭嘴 10`、永久静音、定时静音、到期恢复和重启持久化。
- 模拟重复投递只产生一条回复；SQLite 启动清理执行后没有重复处理。
- 损坏旧 JSON：退出码 1，输出 `旧文件不是有效的 UTF-8 JSON`，不启动 Telegram。
- 1 MiB 上限导入超限数据：退出码 1，输出 `SQLITE_FULL`，事务无部分记录，数据库 `integrity_check=ok` 且文件不超过 1 MiB。
- 原 `data.json`、`jr_ltx.json`、历史、模型配置、其他群状态和生图记录均未被覆盖。

## 升级脚本

`scripts/migrate-ctg-sqlite.sh` 使用四个临时场景通过真实 SQLite 初始化程序和模拟 Docker 边界：

- 正常切换：通过
- 损坏 JSON：通过并回退旧容器
- 新容器启动失败：通过并恢复旧容器
- 目标 SQLite 已存在：通过拒绝覆盖

挂载路径检查确认固定为：

```text
/root/ctg/config.json:/app/config.json:ro
/root/ctg/wrangler.toml:/app/wrangler.toml:ro
/root/ctg/data:/app/data
```

## 结论

当前暂存区已通过源码测试、Node 20 CI 安装、Core/Local 构建、生产包安装、生产 SQLite 迁移冒烟和升级脚本模拟验收，可以准备推送。推送后 GitHub Actions 的 `build.yml` 会再次执行安装、全量测试和构建；master 分支的 Docker workflow 会执行 amd64/arm64 镜像构建并发布。

唯一未执行的是本机真实 Docker 构建和真实群灰度；这两项依赖外部运行环境，不能由当前 Windows 工作区代替证明。
