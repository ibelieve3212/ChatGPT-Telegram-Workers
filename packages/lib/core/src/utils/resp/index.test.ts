import { errorToString, makeResponse200, renderHTML } from './index';

// makeResponse200 是 webhook 的最后一道闸:
// Telegram 遇到非 200 会重投同一条消息, 持续失败会无限重投。
// 所以任何错误都必须转成 200, 但原始状态要保留在头里供排查。

describe('makeResponse200', () => {
    it('null 返回 200 NOT HANDLED', async () => {
        const res = makeResponse200(null);
        expect(res.status).toBe(200);
        expect(await res.text()).toBe('NOT HANDLED');
    });

    it('已经是 200 的原样返回', async () => {
        const original = new Response('ok', { status: 200 });
        const res = makeResponse200(original);
        expect(res.status).toBe(200);
        expect(await res.text()).toBe('ok');
    });

    it('500 转成 200, 原始状态保留在头里', async () => {
        const original = new Response('boom', { status: 500 });
        const res = makeResponse200(original);
        expect(res.status).toBe(200);
        expect(res.headers.get('Original-Status')).toBe('500');
        expect(await res.text()).toBe('boom');
    });

    it('4xx 同样转成 200(否则 Telegram 会重投)', async () => {
        for (const status of [400, 403, 404, 429]) {
            const res = makeResponse200(new Response('x', { status }));
            expect(res.status).toBe(200);
            expect(res.headers.get('Original-Status')).toBe(`${status}`);
        }
    });

    it('保留原有响应头', async () => {
        const original = new Response('x', { status: 400, headers: { 'X-Custom': 'yes' } });
        const res = makeResponse200(original);
        expect(res.headers.get('X-Custom')).toBe('yes');
    });
});

describe('errorToString', () => {
    it('包含 message 和 stack', () => {
        const out = JSON.parse(errorToString(new Error('炸了')));
        expect(out.message).toBe('炸了');
        expect(out.stack).toBeTruthy();
    });

    it('非 Error 对象也能序列化', () => {
        const out = JSON.parse(errorToString({ message: 'custom', stack: 'x' }));
        expect(out.message).toBe('custom');
    });
});

describe('renderHTML', () => {
    it('包装成完整 HTML 文档', () => {
        const html = renderHTML('<p>内容</p>');
        expect(html).toContain('<html');
        expect(html).toContain('<p>内容</p>');
        expect(html).toContain('<title>ChatGPT-Telegram-Workers</title>');
    });
});
