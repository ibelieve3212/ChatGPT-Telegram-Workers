import { createRouter } from './index';

// webhook 入口路由。关键点:
// - 路径分发正确(token 从 params 取)
// - 任何异常都返回 200(避免 Telegram 无限重投)
// - 未知路径 404

function req(path: string, method = 'GET', init: RequestInit = {}): Request {
    return new Request(`https://example.com${path}`, { method, ...init });
}

describe('路由分发', () => {
    it('gET / 返回首页', async () => {
        const r = createRouter();
        const res = await r.fetch(req('/'));
        expect(res.status).toBe(200);
        expect(await res.text()).toContain('ChatGPT-Telegram-Workers');
    });

    it('未知路径 404', async () => {
        const r = createRouter();
        expect((await r.fetch(req('/nothing'))).status).toBe(404);
    });

    it('webhook 路径只接受 POST', async () => {
        const r = createRouter();
        const res = await r.fetch(req('/telegram/42:tok/webhook', 'GET'));
        // GET 不匹配 POST 路由, 落到 * 通配的 404
        expect(res.status).toBe(404);
    });
});

describe('webhook 异常处理', () => {
    it('body 不是 JSON 时返回 200(不触发 Telegram 重投)', async () => {
        const r = createRouter();
        const res = await r.fetch(req('/telegram/42:tok/webhook', 'POST', {
            body: 'not json',
            headers: { 'content-type': 'application/json' },
        }));
        expect(res.status).toBe(200);
    });

    it('handler 内部抛错也返回 200', async () => {
        const r = createRouter();
        // 缺字段的 update, handleUpdate 内部会出错
        const res = await r.fetch(req('/telegram/42:tok/webhook', 'POST', {
            body: JSON.stringify({}),
            headers: { 'content-type': 'application/json' },
        }));
        expect(res.status).toBe(200);
    });
});
