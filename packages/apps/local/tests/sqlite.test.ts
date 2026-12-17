/* eslint-disable test/no-import-node-test -- Local runs on Node 20 with its built-in test runner. */
import type { TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { test } from 'node:test';
import { MemoryCache, SQLiteCache } from 'cloudflare-worker-adapter';
import { BoundedSQLite } from '../src/sqlite';

const MiB = 1024 * 1024;
const now = () => Math.floor(Date.now() / 1000);
async function fixture(t: TestContext) {
    const dir = await mkdtemp(join(process.cwd(), '.sqlite-check-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    return { path: join(dir, 'bot.sqlite'), migrateFrom: join(dir, 'data.json'), maxSizeMB: 1 };
}

// MemoryCache.toString() is exactly the serialization used by the local file adapter.
test('import local format once, keep absolute expiration, dedup, history and permanent mute', async (t) => {
    const options = await fixture(t);
    const legacy = new MemoryCache();
    const history = JSON.stringify([{ role: 'user', content: '你好' }]);
    await legacy.put('history:42', history);
    await legacy.put('companion:state:42:-1', '{"mutedUntil":"permanent"}');
    await legacy.put('companion:image-budget:42:-1', '[{"status":"committed"}]', { expirationTtl: 3600 });
    await legacy.put('processed:1', '1', { expirationTtl: 172800 });
    await legacy.put('old', 'expired', { expiration: now() + 60 });
    const snapshot = JSON.parse(legacy.toString());
    snapshot.old.info.expiration = now() - 10;
    const json = JSON.stringify(snapshot);
    await writeFile(options.migrateFrom, json);
    let db = await BoundedSQLite.open(options);
    try {
        assert.equal(await db.get('history:42'), history);
        assert.equal(await db.get('processed:1'), '1');
        assert.equal(await db.get('companion:image-budget:42:-1'), '[{"status":"committed"}]');
        assert.equal(await db.get('old'), null);
        assert.equal((await db.listKeys('')).length, 4);
        assert.equal(await readFile(options.migrateFrom, 'utf8'), json);
        await db.put('history:42', 'new');
        await db.delete('processed:1');
    } finally { await db.close(); }
    await unlink(options.migrateFrom);
    const clock = t.mock.method(Date, 'now', () => (snapshot['companion:image-budget:42:-1'].info.expiration + 1) * 1000);
    db = await BoundedSQLite.open(options);
    try {
        assert.equal(await db.get('history:42'), 'new');
        assert.equal(await db.get('processed:1'), null);
        assert.equal(await db.get('companion:image-budget:42:-1'), null);
        assert.equal(await db.get('companion:state:42:-1'), '{"mutedUntil":"permanent"}');
    } finally {
        clock.mock.restore();
        await db.close();
    }
});

test('missing, truncated or invalid source fails closed; retry does not see partial inserts', async (t) => {
    const options = await fixture(t);
    await assert.rejects(BoundedSQLite.open(options), /ENOENT/);
    await writeFile(options.migrateFrom, '{"broken":');
    await assert.rejects(BoundedSQLite.open(options), /JSON/);
    const item = { info: { type: 'string', expiration: null }, value: 'kept' };
    await writeFile(options.migrateFrom, JSON.stringify({ first: item, bad: {} }));
    await assert.rejects(BoundedSQLite.open(options), /无效/);
    await writeFile(options.migrateFrom, JSON.stringify({ second: item }));
    const db = await BoundedSQLite.open(options);
    try {
        assert.deepEqual(await db.listKeys(''), ['second']);
    } finally { await db.close(); }
});

test('existing SQLite data is readable and cannot be overwritten by a JSON import', async (t) => {
    const options = await fixture(t);
    const old = new SQLiteCache(options.path);
    await old.put('global_config:42', 'existing');
    // In adapter 1.3.9 close() omits its two prepared list statements.
    for (const key of ['listStatement', 'listNoLimitStatement']) Reflect.get(old, key)?.finalize();
    await old.close();
    await writeFile(options.migrateFrom, '{}');
    await assert.rejects(BoundedSQLite.open(options), /已有数据/);
    const db = await BoundedSQLite.open({ path: options.path });
    try {
        assert.equal(await db.get('global_config:42'), 'existing');
    } finally { await db.close(); }
});

test('over-limit migration is atomic and retryable with a larger cap', async (t) => {
    const options = await fixture(t);
    const source = new MemoryCache();
    await source.put('small', 'value');
    await source.put('big', 'x'.repeat(MiB));
    await writeFile(options.migrateFrom, source.toString());
    await assert.rejects(BoundedSQLite.open(options), /SQLITE_FULL/);
    assert.ok((await stat(options.path)).size <= MiB);
    const db = await BoundedSQLite.open({ ...options, maxSizeMB: 2 });
    try {
        assert.equal(await db.get('small'), 'value');
    } finally { await db.close(); }
    await assert.rejects(BoundedSQLite.open(options), /上限/);
    assert.ok((await stat(options.path)).size > MiB);
});

test('live keys survive SQLITE_FULL; cap reapplied after reopen; reclaimed pages can be reused', async (t) => {
    const { path, maxSizeMB } = await fixture(t);
    const payload = 'x'.repeat(650000);
    let db = await BoundedSQLite.open({ path, maxSizeMB });
    try {
        await db.put('companion:state:42:-1', 'permanent');
        await db.put('processed:live', '1', { expirationTtl: 172800 });
        await db.put('large', payload);
        await assert.rejects(db.put('excess', payload), /SQLITE_FULL/);
    } finally { await db.close(); }
    db = await BoundedSQLite.open({ path, maxSizeMB });
    try {
        await assert.rejects(db.put('excess', payload), /SQLITE_FULL/);
        assert.equal(await db.get('excess'), null);
        assert.equal(await db.get('processed:live'), '1');
        assert.equal(await db.get('companion:state:42:-1'), 'permanent');
        await db.delete('large');
        await db.put('replacement', payload);
        assert.equal(await db.get('replacement'), payload);
        const bytes = (await stat(path)).size;
        assert.ok(bytes <= MiB);
        console.log(`hard limit=${MiB} bytes; file=${bytes} bytes; valid keys preserved`);
    } finally { await db.close(); }
});

test('on capacity pressure retry only after reclaiming expired pages', async (t) => {
    const { path, maxSizeMB } = await fixture(t);
    const db = await BoundedSQLite.open({ path, maxSizeMB });
    try {
        await db.put('old', 'x'.repeat(720000), { expiration: now() - 10 });
        await db.put('fresh', 'y'.repeat(700000));
        assert.deepEqual(await db.listKeys(''), ['fresh']);
        assert.equal(await db.cleanup(), 0);
        assert.ok((await stat(path)).size <= MiB);
    } finally { await db.close(); }
});

test('concurrent writes, literal prefixes, expired keys hidden and physically deleted in batches', async (t) => {
    const { path, maxSizeMB } = await fixture(t);
    const db = await BoundedSQLite.open({ path, maxSizeMB });
    try {
        const expiry = now() - 10;
        await Promise.all(Array.from({ length: 1050 }, (_, i) => db.put(`processed:${i}`, '1', { expiration: expiry })));
        await Promise.all(['k:_%*?[a]', 'K:_%*?[a]', 'k:zzz', 'processed:live'].map(k => db.put(k, 'ok')));
        assert.deepEqual(await db.listKeys('k:_%*?['), ['k:_%*?[a]']);
        assert.deepEqual(await db.listKeys('processed:'), ['processed:live']);
        assert.equal(await db.get('processed:0'), null);
        assert.equal(await db.cleanup(), 1050);
        assert.equal(await db.cleanup(), 0);
        assert.equal(await db.get('processed:live'), 'ok');
    } finally { await db.close(); }
});

test('reject invalid limits and identical paths before writing', async (t) => {
    const options = await fixture(t);
    for (const maxSizeMB of [0, -1, 1.2, Number.NaN]) await assert.rejects(BoundedSQLite.open({ ...options, maxSizeMB }), /maxSizeMB/);
    await assert.rejects(BoundedSQLite.open({ ...options, migrateFrom: options.path }), /migrateFrom/);
    await assert.rejects(stat(options.path), /ENOENT/);
});
