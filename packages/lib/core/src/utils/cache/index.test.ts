import { Cache } from './index';

// Cache 用来缓存已下载的图片 blob。
// 两个隐患: 用普通对象存 key 会被 __proto__ 等特殊键污染;
// get 的返回类型标注了 null 但实现只返回 undefined。

describe('基本存取', () => {
    it('set 后能 get 到', () => {
        const c = new Cache<string>();
        c.set('a', 'value');
        expect(c.get('a')).toBe('value');
    });

    it('未设置返回 undefined', () => {
        const c = new Cache<string>();
        expect(c.get('missing')).toBeUndefined();
    });

    it('覆盖同 key', () => {
        const c = new Cache<string>();
        c.set('a', 'v1');
        c.set('a', 'v2');
        expect(c.get('a')).toBe('v2');
    });

    it('支持对象值', () => {
        const c = new Cache<{ x: number }>();
        const v = { x: 1 };
        c.set('obj', v);
        expect(c.get('obj')).toBe(v);
    });

    it('支持空字符串值(不能被当成未命中)', () => {
        const c = new Cache<string>();
        c.set('empty', '');
        expect(c.get('empty')).toBe('');
    });
});

describe('容量与过期', () => {
    it('超过 maxItems 淘汰最旧的', () => {
        const c = new Cache<number>();
        const nowSpy = jest.spyOn(Date, 'now');
        try {
            for (let i = 0; i < 15; i++) {
                nowSpy.mockReturnValue(1_000_000 + i);
                c.set(`k${i}`, i);
            }
            // 时间保持在 mock 范围内, 否则 get 里的 trim 会把全部条目当成过期
            nowSpy.mockReturnValue(1_000_000 + 14);
            expect(c.get('k0')).toBeUndefined();
            expect(c.get('k4')).toBeUndefined();
            expect(c.get('k5')).toBe(5);
            expect(c.get('k14')).toBe(14);
        } finally {
            nowSpy.mockRestore();
        }
    });

    it('过期条目被清理', () => {
        const c = new Cache<string>();
        const nowSpy = jest.spyOn(Date, 'now');
        nowSpy.mockReturnValue(1_000_000);
        c.set('old', 'v');
        // 1 小时 + 1 秒后
        nowSpy.mockReturnValue(1_000_000 + 60 * 60 * 1000 + 1000);
        expect(c.get('old')).toBeUndefined();
        nowSpy.mockRestore();
    });

    it('未过期条目仍可取', () => {
        const c = new Cache<string>();
        const nowSpy = jest.spyOn(Date, 'now');
        nowSpy.mockReturnValue(1_000_000);
        c.set('fresh', 'v');
        nowSpy.mockReturnValue(1_000_000 + 60 * 1000);
        expect(c.get('fresh')).toBe('v');
        nowSpy.mockRestore();
    });
});

describe('特殊键名不该污染对象', () => {
    it('__proto__ 作为 key 时不影响其他键', () => {
        const c = new Cache<string>();
        c.set('__proto__', 'evil');
        c.set('normal', 'ok');
        expect(c.get('normal')).toBe('ok');
        // 关键: 不能因为存了 __proto__ 就让 cache 本身的行为异常
        expect(Object.getPrototypeOf(c)).toBe(Cache.prototype);
    });

    it('toString 作为 key 时不影响其他键', () => {
        const c = new Cache<string>();
        c.set('toString', 'evil');
        c.set('normal', 'ok');
        expect(c.get('normal')).toBe('ok');
        expect(c.get('toString')).toBe('evil');
    });

    it('constructor 作为 key 时不影响其他键', () => {
        const c = new Cache<string>();
        c.set('constructor', 'evil');
        c.set('normal', 'ok');
        expect(c.get('normal')).toBe('ok');
    });

    it('get 不存在的特殊键不会返回原型上的东西', () => {
        const c = new Cache<string>();
        // 未 set 过 __proto__, get 应该返回 undefined
        expect(c.get('__proto__')).toBeUndefined();
        expect(c.get('toString')).toBeUndefined();
        expect(c.get('constructor')).toBeUndefined();
    });
});

describe('无原型对象(防键名污染)', () => {
    it('存 __proto__ 后能正确取回自己的值', () => {
        const c = new Cache<string>();
        c.set('__proto__', 'my-value');
        // 用无原型对象时, __proto__ 是普通键, 能正常存取
        expect(c.get('__proto__')).toBe('my-value');
    });

    it('存 constructor 后能正确取回', () => {
        const c = new Cache<string>();
        c.set('constructor', 'c-value');
        expect(c.get('constructor')).toBe('c-value');
    });

    it('缓存实例本身的原型不受影响', () => {
        const c = new Cache<string>();
        c.set('__proto__', 'x');
        expect(Object.getPrototypeOf(c)).toBe(Cache.prototype);
    });
});
