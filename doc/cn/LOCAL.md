# 本地部署


## 配置

### 1. 服务器配置`CONFIG_PATH`

```json5
{
  "database": {
    "type": "sqlite", // memory, local, sqlite, redis
    "path": "/app/data/bot.sqlite",
    "maxSizeMB": 256 // SQLite 主库上限，单位 MiB
  },
  "server": { //  server configuration for webhook mode
    "hostname": "0.0.0.0",
    "port": 3000, // must 8787 when using docker
    "baseURL": "https://example.com"
  },
  'proxy': 'http://127.0.0.1:7890', // proxy for telegram api
  "mode": "webhook", // webhook, polling
}
```

> **会话模式 + 慢渠道提示**: 长轮询模式(`mode: polling`)下, LLM 请求不受 webhook 的 40s deadline 钳制(默认放宽到 120s 上限), 适配靠服务端会话重放历史、首字延迟较大的渠道。webhook 模式仍受 40s 钳制(为 Telegram webhook 60s 红线预留发送时间)。可用 `CHAT_COMPLETE_API_TIMEOUT` 环境变量进一步调整(设 0 = 用模式上限)。

### 从 `/root/ctg/data/data.json` 切换到 SQLite（Docker 长轮询）

需要先发布包含 `--sqlite-init` 的新镜像。旧镜像不会执行迁移或限制数据库大小。`config.json` 必须是标准 JSON，不含注释。新建数据库不要设置 `migrateFrom`；原来使用 `local` 的部署可参考 [config.sqlite.example.json](../../config.sqlite.example.json)。

**现有容器 `ctg` 一次性升级**：保留现有 `config.json`，不要预先改成 sqlite。将 [升级脚本](../../scripts/migrate-ctg-sqlite.sh) 放到宿主机 `/root/ctg/` 后执行：

```bash
bash /root/ctg/migrate-ctg-sqlite.sh
docker logs --tail 50 ctg
```

脚本只适用于已运行的 `ctg`、`mode: polling`、旧库 `/app/data/data.json`、目标 `bot.sqlite` 尚不存在的第一次切换。先确认 `/root/ctg` 有空间存放旧 JSON 的副本、主库及临时日志。脚本拉取镜像并检查版本，停旧容器后备份配置和 JSON 到 `/root/ctg/backup-before-sqlite-*`，禁网导入成功才切换配置并重建容器。旧容器会改名并保持停止，不要同时启动两个实例。用 `CTG_DB_MAX_MB=512 bash /root/ctg/migrate-ctg-sqlite.sh` 可在首次迁移时指定其他上限。正常更新镜像无需重跑此脚本。

**手动迁移**：先停旧容器并备份，按示例修改 `/root/ctg/config.json`，保留原有其他字段。可先使用下列命令只初始化数据库，成功后再替换旧容器：

```bash
docker run --rm --network none \
  -v /root/ctg/config.json:/app/config.json:ro \
  -v /root/ctg/data:/app/data \
  ghcr.io/ibelieve3212/chatgpt-telegram-workers:latest node /app/dist/index.js --sqlite-init
```

- `database.path` 和 `database.migrateFrom` 都是容器内路径。旧文件只读，迁移保留绝对过期时间并跳过已过期记录。迁移标记与数据同一事务提交，之后不再读取旧文件；确认成功后可以移除 `migrateFrom`。缺少源文件、格式错误、未标记的目标库已有记录或空间不足时拒绝导入，不启动空库。迁移需要内存解析整个 JSON。
- `database.maxSizeMB` 默认 256（MiB，正整数），限制 SQLite **主文件**，不是 `/root/ctg` 总大小。回滚日志、备份、旧 JSON、`jr_ltx.json` 和 Docker 日志另计。首次启动和每 5 分钟按批清理到期记录，空闲页留作复用，文件不一定缩小。不会强删未过期去重、配额或永久记录。有效页占用达到 80% 时维护任务会告警；写满时尝试回收，仍不足则报 `SQLITE_FULL`，消息处理可能暂停。检查磁盘空间，必要时提高上限并重启。现有 SQLite 文件已超过配置上限时拒绝启动，不会截断。
- 回退时先停止新容器，保存新库，再恢复备份的 `config.json` 和对应旧容器；切换之后写入 SQLite 的数据不会自动回写旧 JSON。备份包含聊天记录和配置，限制访问并妥善保存。

### 2. toml 配置`TOML_PATH`
toml 内容与cloudflare workers配置文件兼容


## 本地运行

```shell
pnpm install
pnpm run start:local
```
或者

```shell
pnpm install
pnpm run build:local
CONFIG_PATH=./config.json TOML_PATH=./wrangler.toml pnpm run start:dist
```


## ed2k 索引（可选）

`/av` 卡片末尾的 ed2k 链接来自一个本地 JSON 文件，由 `AV_LTX_FILE` 指定：

```toml
# wrangler.toml
AV_LTX_FILE = "/app/data/jr_ltx.json"
```

文件名和格式与 `jr_av.py` 的 `jr_ltx.json` 一致（`{归一化番号: ["ed2k://..."]}`），两边的文件可以直接互换。

**更新方式**（ltx 站点需要人机验证，无法自动抓取）：

1. 浏览器打开 https://ltx.libray.workers.dev/ ，点一下「验证您是人」
2. F12 → Console 执行 `document.cookie`，复制 `ltx_pass=` 后面那串
3. 在**同一台机器**上运行：

   ```shell
   node scripts/ltx-pull.mjs --cookie "粘贴 ltx_pass 的值"
   ```

   默认输出 `data/jr_ltx.json`，可用 `--out` 指定别处。脚本遇到 403 会提示重新验证，不会覆盖旧文件。

4. 把生成的文件放到 `AV_LTX_FILE` 指向的位置，重启容器

> 验证 cookie 有效期约 7 天，且**不能跨 IP 使用**（多个 IP 共用会被服务端作废）。所以请在点验证的那台机器上抓取，只把生成的 JSON 传到服务器。

Docker 部署时需要把这个目录挂进容器，否则容器重建后文件就没了：

```shell
docker run -d -p 8787:8787 \
  -v /root/ctg/config.json:/app/config.json:ro \
  -v /root/ctg/wrangler.toml:/app/wrangler.toml:ro \
  -v /root/ctg/data:/app/data \
  chatgpt-telegram-workers:latest
```

未配置 `AV_LTX_FILE` 时 `/av` 一切正常，只是不带 ed2k 段。

## Docker 运行

### 1. 编译image

```bash
docker build -t chatgpt-telegram-workers:latest .
```
or
```shell
pnpm run build:docker # 更快(直接使用本地构建的结果创建镜像)
```

### 2. 运行容器

```bash
docker run -d --name ctg --restart unless-stopped \
  -v /root/ctg/config.json:/app/config.json:ro \
  -v /root/ctg/wrangler.toml:/app/wrangler.toml:ro \
  -v /root/ctg/data:/app/data \
  --log-opt max-size=10m --log-opt max-file=3 \
  chatgpt-telegram-workers:latest
```


## docker-compose 运行

仓库中的 `docker-compose.yaml` 已使用宿主机 `/root/ctg`。不要与同名的 `docker run` 容器同时启动。

```bash
docker-compose up # edit the docker-compose.yml to change the config file path
```


## 使用 GHCR 镜像 (GitHub Actions 构建)

镜像由 GitHub Actions 在每次 push 到 master 时自动构建并推送到 GHCR:

https://github.com/ibelieve3212/ChatGPT-Telegram-Workers/pkgs/container/chatgpt-telegram-workers

```shell
docker pull ghcr.io/ibelieve3212/chatgpt-telegram-workers:latest
docker run -d --name ctg --restart unless-stopped \
  -v /root/ctg/config.json:/app/config.json:ro \
  -v /root/ctg/wrangler.toml:/app/wrangler.toml:ro \
  -v /root/ctg/data:/app/data \
  --log-opt max-size=10m --log-opt max-file=3 \
  ghcr.io/ibelieve3212/chatgpt-telegram-workers:latest
```
