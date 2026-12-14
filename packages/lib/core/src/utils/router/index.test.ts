import { Router } from './index';

// Router 是 webhook 入口的路径分发器。正则生成错了会导致路由匹配不到
// 或匹配到错误的 handler(比如 /webhook 被 /webhook/xxx 抢走)。

function makeRouter(base = '') {
    return new Router({ base });
}

function req(path: string, method = 'GET'): Request {
    return new Request(`https://example.com${path}`, { method });
}

describe('路径匹配', () => {
    it('精确路径', async () => {
        const r = makeRouter().get('/hello', () => new Response('ok'));
        const res = await r.fetch(req('/hello'));
        expect(res.status).toBe(200);
        expect(await res.text()).toBe('ok');
    });

    it('不匹配的路径返回 404', async () => {
        const r = makeRouter().get('/hello', () => new Response('ok'));
        expect((await r.fetch(req('/other'))).status).toBe(404);
    });

    it('base 前缀生效', async () => {
        const r = makeRouter('/api').get('/hello', () => new Response('ok'));
        expect((await r.fetch(req('/api/hello'))).status).toBe(200);
        expect((await r.fetch(req('/hello'))).status).toBe(404);
    });

    it('方法不匹配返回 404', async () => {
        const r = makeRouter().get('/x', () => new Response('ok'));
        expect((await r.fetch(req('/x', 'POST'))).status).toBe(404);
    });

    it('aLL 匹配任意方法', async () => {
        const r = makeRouter().all('/x', () => new Response('ok'));
        for (const m of ['GET', 'POST', 'PUT', 'DELETE', 'PATCH']) {
            expect((await r.fetch(req('/x', m))).status).toBe(200);
        }
    });
});

describe('命名参数', () => {
    it(':id 提取到 params', async () => {
        const r = makeRouter().get('/user/:id', request => new Response(request.params!.id));
        const res = await r.fetch(req('/user/42'));
        expect(await res.text()).toBe('42');
    });

    it('多个参数', async () => {
        const r = makeRouter().get('/a/:x/b/:y', request => new Response(`${request.params!.x}-${request.params!.y}`));
        expect(await (await r.fetch(req('/a/1/b/2'))).text()).toBe('1-2');
    });

    it('参数不跨斜杠', async () => {
        const r = makeRouter().get('/user/:id', request => new Response(request.params!.id));
        // /user/1/2 不该匹配 :id=1/2
        expect((await r.fetch(req('/user/1/2'))).status).toBe(404);
    });
});

describe('通配符', () => {
    it('* 匹配任意后缀', async () => {
        const r = makeRouter().get('/files/*', () => new Response('hit'));
        expect((await r.fetch(req('/files/a/b/c.txt'))).status).toBe(200);
    });
});

describe('查询参数', () => {
    it('普通参数', async () => {
        const r = makeRouter().get('/q', request => new Response(JSON.stringify(request.query)));
        const res = await r.fetch(req('/q?a=1&b=2'));
        expect(JSON.parse(await res.text())).toEqual({ a: '1', b: '2' });
    });

    it('重复 key 合成数组', async () => {
        const r = makeRouter().get('/q', request => new Response(JSON.stringify(request.query)));
        const res = await r.fetch(req('/q?a=1&a=2&a=3'));
        expect(JSON.parse(await res.text())).toEqual({ a: ['1', '2', '3'] });
    });

    it('无参数时是空对象', async () => {
        const r = makeRouter().get('/q', request => new Response(JSON.stringify(request.query)));
        const res = await r.fetch(req('/q'));
        expect(JSON.parse(await res.text())).toEqual({});
    });
});

describe('多 handler 链', () => {
    it('返回 null 时继续下一个', async () => {
        const calls: string[] = [];
        const r = makeRouter().get(
            '/x',
            () => {
                calls.push('a');
                return null;
            },
            () => {
                calls.push('b');
                return new Response('done');
            },
        );
        const res = await r.fetch(req('/x'));
        expect(calls).toEqual(['a', 'b']);
        expect(await res.text()).toBe('done');
    });

    it('第一个返回响应就停止', async () => {
        const calls: string[] = [];
        const r = makeRouter().get(
            '/x',
            () => {
                calls.push('a');
                return new Response('first');
            },
            () => {
                calls.push('b');
                return new Response('second');
            },
        );
        expect(await (await r.fetch(req('/x'))).text()).toBe('first');
        expect(calls).toEqual(['a']);
    });
});

describe('错误处理', () => {
    it('handler 抛错时走 errorHandler', async () => {
        const r = makeRouter().get('/boom', () => {
            throw new Error('炸了');
        });
        const res = await r.fetch(req('/boom'));
        expect(res.status).toBe(500);
        expect(await res.text()).toContain('炸了');
    });

    it('自定义 errorHandler 生效', async () => {
        const r = makeRouter().get('/boom', () => {
            throw new Error('炸了');
        });
        r.errorHandler = async () => new Response('自定义', { status: 418 });
        const res = await r.fetch(req('/boom'));
        expect(res.status).toBe(418);
    });
});

describe('route 属性', () => {
    it('命中时设置 request.route', async () => {
        const r = makeRouter().get('/hello', request => new Response(request.route));
        expect(await (await r.fetch(req('/hello'))).text()).toBe('/hello');
    });
});
