import type { KVNamespaceBinding } from '@chatgpt-telegram-workers/core';
import type { CacheStore, CacheType, PutCacheInfo } from 'cloudflare-worker-adapter';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { calculateExpiration, createSQLCacheStmt, decodeCacheItem, isExpired } from 'cloudflare-worker-adapter';
import sqlite3 from 'sqlite3';

export interface SQLiteOptions {
    path?: string;
    maxSizeMB?: number;
    migrateFrom?: string;
}

const MiB = 1024 * 1024;
const cleanupInterval = 5 * 60_000;
const table = 'CACHES_v2'; // Same schema and value encoding as cloudflare-worker-adapter.
const sql = createSQLCacheStmt(table);
const validTypes = new Set<CacheType>(['string', 'text', 'json', 'stream', 'arrayBuffer']);
const nowSeconds = () => Math.floor(Date.now() / 1000);

async function readLocalFile(path: string): Promise<Record<string, CacheStore>> {
    const bytes = await readFile(path);
    let raw: unknown;
    try {
        raw = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    } catch {
        // SyntaxError can include message text or credentials from the old store.
        throw new Error('[sqlite] 旧文件不是有效的 UTF-8 JSON，已停止迁移');
    }
    if (!raw || typeof raw !== 'object' || Array.isArray(raw))
        throw new Error('[sqlite] 旧文件不是 local 数据库');
    return raw as Record<string, CacheStore>;
}

/** Single local writer. PRAGMA max_page_count must be set on the actual writing connection at every open. */
export class BoundedSQLite implements KVNamespaceBinding {
    private timer?: ReturnType<typeof setInterval>;
    private cleaning?: Promise<number>;
    private nextFullCheck = 0;
    private maxPages = 0;
    private pageSize = 0;

    private constructor(private readonly db: sqlite3.Database) {}

    static async open(options: SQLiteOptions): Promise<BoundedSQLite> {
        const { path, maxSizeMB = 256, migrateFrom } = options;
        if (!path?.trim())
            throw new Error('[sqlite] 必须设置 database.path');
        if (!Number.isSafeInteger(maxSizeMB) || maxSizeMB < 1 || maxSizeMB > 1_048_576) {
            throw new Error('[sqlite] database.maxSizeMB 必须是 1～1048576 之间的整数（MiB）');
        }
        if (migrateFrom !== undefined && (!migrateFrom?.trim() || resolve(path) === resolve(migrateFrom))) {
            throw new Error('[sqlite] migrateFrom 必须指向独立的旧 data.json');
        }
        const db = await new Promise<sqlite3.Database>((ok, fail) => {
            const connection = new sqlite3.Database(path, err => err ? fail(err) : ok(connection));
        });
        db.serialize();
        db.configure('busyTimeout', 5000);
        const store = new BoundedSQLite(db);
        try {
            await store.initialize(maxSizeMB, migrateFrom);
            store.timer = setInterval(() => {
                store.cleanup().catch(err => console.error('[sqlite] 清理过期记录失败', err));
            }, cleanupInterval);
            store.timer.unref();
            return store;
        } catch (err) {
            await store.close();
            throw err;
        }
    }

    private run(query: string, params: unknown[] = []): Promise<number> {
        return new Promise((ok, fail) => {
            this.db.run(query, params, function (err) {
                err ? fail(err) : ok(this.changes);
            });
        });
    }

    private row<T>(query: string, params: unknown[] = []): Promise<T | undefined> {
        return new Promise((ok, fail) => {
            this.db.get<T>(query, params, (err, row) => err ? fail(err) : ok(row));
        });
    }

    private async initialize(maxSizeMB: number, source?: string) {
        const page = await this.row<{ page_size: number }>('PRAGMA page_size');
        if (!page?.page_size)
            throw new Error('[sqlite] 无法读取页大小');
        this.pageSize = page.page_size;
        this.maxPages = Math.floor(maxSizeMB * MiB / this.pageSize);
        const cap = await this.row<{ max_page_count: number }>(`PRAGMA max_page_count = ${this.maxPages}`);
        if (cap?.max_page_count !== this.maxPages) {
            throw new Error(`[sqlite] 无法设置 ${maxSizeMB} MiB 上限，请检查现有库大小；不会截断原库`);
        }
        // Keep rollback journals temporary; an unbounded WAL must not defeat the main file limit.
        const journal = await this.row<{ journal_mode: string }>('PRAGMA journal_mode = DELETE');
        if (journal?.journal_mode !== 'delete' && journal?.journal_mode !== 'memory')
            throw new Error('[sqlite] 无法设置回滚日志模式');
        await this.run(sql.create);
        await this.run(`CREATE INDEX IF NOT EXISTS ctg_expiry ON ${table}(expiration) WHERE expiration > 0`);
        if (source)
            await this.migrate(source);
        const removed = await this.cleanup();
        console.log(`[sqlite] 主库上限 ${maxSizeMB} MiB，每 5 分钟清理过期记录，启动清理 ${removed} 条`);
    }

    private async migrate(source: string) {
        await this.run('BEGIN IMMEDIATE');
        try {
            await this.run('CREATE TABLE IF NOT EXISTS ctg_migrations (name TEXT PRIMARY KEY)');
            if (await this.row('SELECT 1 FROM ctg_migrations WHERE name=?', ['local-v1'])) {
                await this.run('COMMIT');
                console.log('[sqlite] 已完成 local 迁移，跳过旧文件');
                return;
            }
            if (await this.row(`SELECT 1 FROM ${table} LIMIT 1`)) {
                throw new Error('[sqlite] 目标库已有数据，拒绝合并。使用空库迁移，或移除 migrateFrom 使用现有库');
            }
            const records = await readLocalFile(source);
            let imported = 0;
            let expired = 0;
            for (const key of Object.keys(records)) {
                const item = records[key];
                const expiry = item?.info?.expiration ?? -1;
                if (!key || typeof item?.value !== 'string' || !validTypes.has(item.info?.type) || !Number.isSafeInteger(expiry)) {
                    throw new Error('[sqlite] 旧文件存在无效的 local 记录，已停止迁移');
                }
                if (isExpired(expiry)) {
                    expired++;
                    continue;
                }
                await this.run(`INSERT INTO ${table}(key,value,type,expiration) VALUES(?,?,?,?)`, [key, item.value, item.info.type, expiry]);
                imported++;
            }
            await this.run('INSERT INTO ctg_migrations(name) VALUES(?)', ['local-v1']);
            await this.run('COMMIT');
            console.log(`[sqlite] 迁移成功：导入 ${imported} 条，跳过过期 ${expired} 条；旧 JSON 未改动`);
        } catch (err) {
            // SQLITE_FULL sometimes rolls the transaction back itself.
            await this.run('ROLLBACK').catch(() => {});
            throw err;
        }
    }

    async get(key: string) {
        const row = await this.row<{ expiration: number; value: string; type: CacheType }>(sql.get, [key]);
        return !row || isExpired(row.expiration) ? null : decodeCacheItem(row.value, row.type);
    }

    async put(key: string, value: string, info?: PutCacheInfo) {
        const expiry = calculateExpiration(info) ?? -1;
        const write = () => this.run(sql.upsert, [key, value, 'string', expiry, value, 'string', expiry]);
        try {
            await write();
        } catch (err) {
            if ((err as NodeJS.ErrnoException).code !== 'SQLITE_FULL')
                throw err;
            if (Date.now() < this.nextFullCheck)
                throw err;
            this.nextFullCheck = Date.now() + 60_000;
            console.error('[sqlite] SQLITE_FULL：已达容量上限或磁盘已满，尝试清理过期数据；请检查磁盘及 maxSizeMB');
            if (!await this.cleanup())
                throw err;
            await write();
        }
    }

    async delete(key: string) {
        await this.run(sql.delete, [key]);
    }

    listKeys(prefix: string): Promise<string[]> {
        // Literal, case-sensitive prefix. Avoid LIKE treating '_' in a chat key as a wildcard.
        const pattern = `${prefix.replace(/[[*?]/g, '[$&]')}*`;
        return new Promise((ok, fail) => {
            this.db.all<{ key: string }>(`SELECT key FROM ${table} WHERE key GLOB ?
                AND (expiration IS NULL OR expiration <= 0 OR expiration >= ?) ORDER BY key`, [pattern, nowSeconds()], (err, rows) => err ? fail(err) : ok(rows.map(row => row.key)));
        });
    }

    cleanup(): Promise<number> {
        this.cleaning ??= this.purgeExpired().finally(() => {
            this.cleaning = undefined;
        });
        return this.cleaning;
    }

    private async purgeExpired() {
        const cutoff = nowSeconds();
        let total = 0;
        // Bound journal size and let incoming requests run between batches. Freed pages are reusable.
        for (;;) {
            const removed = await this.run(`DELETE FROM ${table} WHERE id IN (
                SELECT id FROM ${table} WHERE expiration > 0 AND expiration < ? ORDER BY expiration LIMIT 1000)`, [cutoff]);
            total += removed;
            if (removed < 1000)
                break;
        }
        const pages = await this.row<{ used: number }>('SELECT page_count - freelist_count AS used FROM pragma_page_count(), pragma_freelist_count()');
        if (pages && pages.used >= this.maxPages * 0.8) {
            console.warn(`[sqlite] 已使用 ${(pages.used * this.pageSize / MiB).toFixed(1)} MiB（上限的 ${Math.floor(pages.used * 100 / this.maxPages)}%）`);
        }
        return total;
    }

    async close() {
        clearInterval(this.timer);
        await this.cleaning?.catch(() => {});
        await new Promise<void>((ok, fail) => this.db.close(err => err ? fail(err) : ok()));
    }
}
