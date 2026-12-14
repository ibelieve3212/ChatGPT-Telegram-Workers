import type { TelegramBotAPI } from '@chatgpt-telegram-workers/core';
import type { GetUpdatesResponse } from 'telegram-bot-api-types';
import type * as Telegram from 'telegram-bot-api-types';
import { createTelegramBotAPI, decidePollingAction } from '@chatgpt-telegram-workers/core';

export async function runPolling(tokens: string[], handler: (token: string, update: Telegram.Update) => Promise<Response | null>) {
    const clients: Record<string, TelegramBotAPI> = {};
    const offset: Record<string, number> = {};
    for (const token of tokens) {
        offset[token] = 0;
        const api = createTelegramBotAPI(token);
        clients[token] = api;
        const name = await api.getMeWithReturns();
        await api.deleteWebhook({});
        console.log(`@${name.result.username} Webhook deleted, If you want to use webhook, please set it up again.`);
    }

    const keepRunning = true;
    // eslint-disable-next-line no-unmodified-loop-condition
    while (keepRunning) {
        for (const token of tokens) {
            try {
                // 长轮询: 不传 timeout 时 Telegram 默认 0(立即返回), 外层 while(true) 会变成空转轮询。
                // 取 10s: 客户端有 15s 硬超时(TELEGRAM_API_TIMEOUT_MS), 留 5s 余量避免自家人先报超时。
                const resp = await clients[token].getUpdates({ offset: offset[token], timeout: 10 });
                // 任何非 200 都不能当成功 body 解析: 429 没有 Retry-After 时尤其危险,
                // 会把错误体当 updates, result 为 undefined 导致每轮抛错后立刻重试(热循环)。
                const decision = decidePollingAction(resp.status, resp.headers.get('Retry-After'));
                if (decision.action === 'continue') {
                    console.log(decision.reason);
                    await new Promise(resolve => setTimeout(resolve, decision.waitMs));
                    continue;
                }
                const body = await resp.json() as GetUpdatesResponse;
                // 200 但 body.ok=false(少见, 某些代理会这样返回)同样没有 result
                if (!Array.isArray(body?.result)) {
                    console.error(`getUpdates returned no result: ${JSON.stringify(body).slice(0, 200)}`);
                    await new Promise(resolve => setTimeout(resolve, 1_000));
                    continue;
                }
                const result = body.result;
                for (const update of result) {
                    if (update.update_id >= offset[token]) {
                        offset[token] = update.update_id + 1;
                    }
                    setImmediate(async () => {
                        await handler(token, update).catch(console.error);
                    });
                }
            } catch (e) {
                console.error(e);
            }
        }
    }
}
