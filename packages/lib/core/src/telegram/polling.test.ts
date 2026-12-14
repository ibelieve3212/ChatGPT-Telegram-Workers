import { decidePollingAction, DEFAULT_ERROR_WAIT_MS, DEFAULT_RATE_LIMIT_WAIT_MS, MAX_WAIT_MS } from './polling';

// 长轮询的错误处理: 关键是"任何非 200 都不能当成功 body 解析"。
// 旧实现里 429 没有 Retry-After 时会直接往下走, 把错误体当 updates,
// result 为 undefined -> for...of 抛 TypeError -> 立刻下一轮 -> 热循环。

describe('429 限流', () => {
    it('有 Retry-After 时按其值退避', () => {
        expect(decidePollingAction(429, '30')).toEqual({
            action: 'continue',
            waitMs: 30_000,
            reason: 'HTTP 429, retry after 30s',
        });
    });

    it('没有 Retry-After 时用默认退避, 不能直接往下走', () => {
        const d = decidePollingAction(429, null);
        expect(d.action).toBe('continue');
        expect(d.waitMs).toBe(DEFAULT_RATE_LIMIT_WAIT_MS);
        expect(d.waitMs).toBeGreaterThan(0);
    });

    it('retry-After 为空串 / 非法值 / 0 / 负数都退回默认', () => {
        for (const bad of ['', 'abc', '0', '-5', undefined]) {
            const d = decidePollingAction(429, bad as any);
            expect(d.action).toBe('continue');
            expect(d.waitMs).toBe(DEFAULT_RATE_LIMIT_WAIT_MS);
        }
    });

    it('retry-After 过大时被钳制到上限', () => {
        const d = decidePollingAction(429, '99999');
        expect(d.waitMs).toBe(MAX_WAIT_MS);
    });
});

describe('其它非 200', () => {
    it('500 / 502 / 503 都要退避, 不解析 body', () => {
        for (const status of [500, 502, 503]) {
            const d = decidePollingAction(status, null);
            expect(d.action).toBe('continue');
            expect(d.waitMs).toBe(DEFAULT_ERROR_WAIT_MS);
        }
    });

    it('403 / 404 也退避(不当成功)', () => {
        for (const status of [403, 404]) {
            const d = decidePollingAction(status, null);
            expect(d.action).toBe('continue');
            expect(d.waitMs).toBe(DEFAULT_ERROR_WAIT_MS);
        }
    });
});

describe('200 正常', () => {
    it('返回 process, 不等待', () => {
        expect(decidePollingAction(200, null)).toEqual({ action: 'process', waitMs: 0 });
    });

    it('200 时忽略 Retry-After 头', () => {
        expect(decidePollingAction(200, '30')).toEqual({ action: 'process', waitMs: 0 });
    });
});
