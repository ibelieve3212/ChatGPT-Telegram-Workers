#!/usr/bin/env bash
# One-time upgrade of the existing /root/ctg Docker deployment. Run on the Docker host as root.
set -euo pipefail
umask 077
root=/root/ctg
image=${CTG_IMAGE:-ghcr.io/ibelieve3212/chatgpt-telegram-workers:latest}
limit=${CTG_DB_MAX_MB:-256}
command -v docker >/dev/null || { echo '请在安装 Docker 的宿主机上运行' >&2; exit 1; }
[[ $limit =~ ^[1-9][0-9]{0,6}$ ]] && (( limit <= 1048576 )) || { echo 'CTG_DB_MAX_MB 不是有效容量' >&2; exit 1; }
exec 9> "$root/.sqlite-migration.lock"
flock -n 9 || { echo '当前已有迁移任务在运行' >&2; exit 1; }
for file in config.json wrangler.toml data/data.json; do
    [[ -f "$root/$file" ]] || { echo "缺少 $root/$file，未切换" >&2; exit 1; }
done
for file in "$root/data/bot.sqlite"{,-journal,-wal,-shm}; do
    if [[ -e "$file" || -L "$file" ]]; then
        echo "$file 已存在，拒绝重复切换或覆盖。请先核对当前数据库和备份。" >&2
        exit 1
    fi
done
[[ $(docker inspect --format '{{.State.Running}}' ctg) == true ]] || { echo '请确认旧容器 ctg 正在运行' >&2; exit 1; }
mounts=$(docker inspect --format '{{range .Mounts}}{{println .Source .Destination}}{{end}}' ctg)
for file in config.json wrangler.toml data; do
    grep -Fxq "$root/$file /app/$file" <<<"$mounts" || { echo "ctg 的 $file 挂载与预期不符，未切换" >&2; exit 1; }
done
docker pull "$image"
# Budget for a backup, the DB, a possible rollback journal and 64 MiB of headroom.
required=$(( $(stat -c %s "$root/data/data.json") / 1024 + (limit * 2 + 64) * 1024 ))
for dir in "$root" "$root/data"; do
    available=$(df -Pk "$dir" | awk 'END {print $4}')
    (( available >= required )) || { echo "$dir 空间不足，迁移前至少预留 $required KiB" >&2; exit 1; }
done
# Verify this is a migration-capable build and preserve other config fields before stopping the old bot.
backup=$(mktemp -d "$root/backup-before-sqlite-XXXXXXXX")
docker run --rm --network none -v /root/ctg/config.json:/app/config.json:ro "$image" node -e '
    const fs = require("node:fs");
    if (!fs.readFileSync("/app/dist/index.js", "utf8").includes("--sqlite-init")) throw Error("请先发布带 SQLite 迁移功能的镜像");
    const config = JSON.parse(fs.readFileSync("/app/config.json", "utf8"));
    const db = config.database;
    if (db.type !== "local" || db.path !== "/app/data/data.json" || config.mode !== "polling") throw Error("仅适用于 local /app/data/data.json + polling");
    const maxSizeMB = Number(process.argv[1]);
    config.database = {type:"sqlite",path:"/app/data/bot.sqlite",migrateFrom:db.path,maxSizeMB};
    console.log(JSON.stringify(config, null, 2));
' "$limit" > "$backup/config.next.json"
cp -p "$root/config.json" "$backup/config.json"
echo "备份目录：$backup"
old="ctg-before-sqlite-${backup##*-}"
renamed=0
switched=0
rollback() {
    local status=$?
    trap - EXIT
    if (( switched )); then cp -p "$backup/config.json" "$root/config.json"; fi
    if (( renamed )); then docker rename "$old" ctg; fi
    # Never use a partially migrated or out-of-date DB on a subsequent migration attempt.
    for file in "$root/data/bot.sqlite"{,-journal,-wal,-shm}; do
        if [[ -f "$file" ]]; then mv "$file" "$backup/"; fi
    done
    docker start ctg
    echo "迁移未完成，已恢复旧容器；请检查 $backup" >&2
    exit "$status"
}
docker stop ctg
trap rollback EXIT
trap 'exit 130' INT TERM
cp -p "$root/data/data.json" "$backup/data.json"
docker run --rm --network none \
    -v "$backup/config.next.json:/app/config.json:ro" \
    -v /root/ctg/data:/app/data \
    "$image" node /app/dist/index.js --sqlite-init
[[ -s "$root/data/bot.sqlite" ]]
docker rename ctg "$old"
renamed=1
mv "$backup/config.next.json" "$root/config.json"
switched=1
# Separate create/start so only a container created by this invocation can be removed on start failure.
container=$(docker create --name ctg --restart unless-stopped \
    -v /root/ctg/config.json:/app/config.json:ro \
    -v /root/ctg/wrangler.toml:/app/wrangler.toml:ro \
    -v /root/ctg/data:/app/data \
    --log-opt max-size=10m --log-opt max-file=3 "$image")
# Do not switch files out from under a started container on Ctrl+C.
trap '' INT TERM
if ! docker start "$container"; then
    docker rm "$container"
    exit 1
fi
trap - EXIT INT TERM
printf '已启动 ctg，旧容器 %s 保持停止。请用 docker logs --tail 50 ctg 核对启动状态。\n' "$old"
