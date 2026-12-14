// 长轮询的错误处理决策: 只做"拿到的响应该怎么处理"的纯计算, 不碰网络和定时器,
// 便于测试。apps/local 的 runPolling 用它决定下一轮要不要 sleep、sleep 多久。

export interface PollingDecision {
    // continue: 跳过本轮, 退避后重试
    // process: 正常解析 body 处理 updates
    action: 'continue' | 'process';
    // action 为 continue 时等待的毫秒数
    waitMs: number;
    reason?: string;
}

// 没给 Retry-After 时的默认退避: 5 秒(与 Telegram 常见的 429 建议值接近)
export const DEFAULT_RATE_LIMIT_WAIT_MS = 5_000;
// 其它非 200(5xx 等)的退避
export const DEFAULT_ERROR_WAIT_MS = 1_000;
// 单次退避上限, 避免 Retry-After 异常大时长时间卡死
export const MAX_WAIT_MS = 60_000;

export function decidePollingAction(status: number, retryAfterHeader: string | null | undefined): PollingDecision {
    if (status === 429) {
        const parsed = Number.parseInt(retryAfterHeader || '');
        // 没有/非法/非正的 Retry-After 时也必须退避:
        // 否则会把 429 的错误体当成 updates 解析(result 为 undefined),
        // 每轮抛 TypeError 后立刻进入下一轮, 形成热循环打爆配额。
        const waitMs = Number.isFinite(parsed) && parsed > 0
            ? Math.min(parsed * 1000, MAX_WAIT_MS)
            : DEFAULT_RATE_LIMIT_WAIT_MS;
        return { action: 'continue', waitMs, reason: `HTTP 429, retry after ${waitMs / 1000}s` };
    }
    if (status !== 200) {
        return { action: 'continue', waitMs: DEFAULT_ERROR_WAIT_MS, reason: `HTTP ${status}` };
    }
    return { action: 'process', waitMs: 0 };
}
