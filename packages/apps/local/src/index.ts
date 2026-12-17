import type { KVNamespaceBinding } from '@chatgpt-telegram-workers/core';
import type { SQLiteOptions } from './sqlite';
import * as fs from 'node:fs';
import process from 'node:process';
import { createRouter, ENV, handleUpdate, ltxTableSize, setLtxTable } from '@chatgpt-telegram-workers/core';
import { createCache, defaultRequestBuilder, initEnv, installFetchProxy, startServerV2 } from 'cloudflare-worker-adapter';
import { BoundedSQLite } from './sqlite';
import { runPolling } from './telegram';

interface Config {
    database: ({ type: 'sqlite' } & SQLiteOptions) | { type: 'memory' | 'local' | 'redis'; path?: string };
    server?: {
        hostname?: string;
        port?: number;
        baseURL: string;
    };
    proxy?: string;
    mode: 'webhook' | 'polling';
}

const {
    CONFIG_PATH = '/app/config.json',
    TOML_PATH = '/app/wrangler.toml',
} = process.env;

// 读取配置文件
const config: Config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf-8'));

// 等待迁移和容量校验成功后才启动 Telegram；失败不可回退到空库。
async function openDatabase(options: Config['database']): Promise<KVNamespaceBinding> {
    if (options.type === 'sqlite')
        return BoundedSQLite.open(options);
    const cache = createCache(options.type, { uri: options.path || '' });
    return {
        get: key => cache.get(key),
        put: (key, value, info) => cache.put(key, value, info),
        delete: key => cache.delete(key),
        listKeys: cache.list?.bind(cache),
    };
}

async function main() {
    // 先离线迁移并退出，不读 Bot 凭据，也不启动第二个轮询实例。
    if (process.argv.includes('--sqlite-init')) {
        if (config.database.type !== 'sqlite')
            throw new Error('--sqlite-init 仅适用于 sqlite 配置');
        const store = await BoundedSQLite.open(config.database);
        await store.close();
        console.log('[sqlite] 初始化完成，未启动 Telegram');
        return;
    }
    const database = await openDatabase(config.database);
    console.log(`database: ${config.database.type} is ready`);

    // 初始化环境变量
    // 注意: 不再覆盖 DEFAULT_PARSE_MODE。
    // 此前用 telegramify-markdown 的 'remove' 模式移除了所有 markdown 标记, 导致本地版消息无格式。
    // 现与 Workers 版一致: 默认 HTML 模式, markdown 由 core 的 markdownToHtml 转换渲染;
    // 超长消息(>4096)由 core 拆分后逐条发送。
    const env = initEnv(TOML_PATH, { DATABASE: database });
    ENV.merge(env);
    if (ENV.GROUP_COMPANION_ENABLE && config.database.type === 'memory') {
        console.warn('[companion] 当前数据库为 memory，容器重启后生图配额与静音状态将丢失，建议改用 sqlite / local / redis');
    }

    if (config.proxy) {
        installFetchProxy(config.proxy);
    }

    // 载入 ed2k 索引(可选): 只读本地文件, 不联网。
    // 文件由 scripts/ltx-pull.mjs 手动生成; 没有就跳过, /av 正常出卡只是不带 ed2k 段。
    if (ENV.AV_LTX_FILE) {
        try {
            const table = JSON.parse(fs.readFileSync(ENV.AV_LTX_FILE, 'utf-8'));
            setLtxTable(table);
            console.log(`ed2k 索引: ${ltxTableSize()} 个番号 (${ENV.AV_LTX_FILE})`);
        } catch (e) {
            console.warn(`ed2k 索引读取失败, 跳过: ${ENV.AV_LTX_FILE}`, e);
        }
    }

    // 启动服务
    if (config.mode === 'webhook' && config.server !== undefined) {
        const router = createRouter();
        startServerV2(
            config.server.port || 8787,
            config.server.hostname || '0.0.0.0',
            env,
            { baseURL: config.server.baseURL },
            defaultRequestBuilder,
            router.fetch,
        );
    } else {
        // 长轮询模式: 无 Telegram webhook 60s 红线, 解除 LLM 请求 40s deadline 钳制,
        // 由 CHAT_COMPLETE_API_TIMEOUT 控制实际上限(默认放宽到 120s)。
        ENV.IS_POLLING_MODE = true;
        runPolling(
            ENV.TELEGRAM_AVAILABLE_TOKENS,
            handleUpdate,
        ).catch(console.error);
    }
}

main().catch((error) => {
    console.error('[local] 启动失败', error);
    process.exitCode = 1;
});
