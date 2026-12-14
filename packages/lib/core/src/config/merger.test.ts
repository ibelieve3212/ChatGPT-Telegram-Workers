import { ConfigMerger } from './merger';

// ConfigMerger 是环境变量解析的核心: 字符串 -> 数字/布尔/数组/对象。
// 解析错了会导致配置静默失效(比如把 "0" 解析成 NaN, 或把 "true" 解析成 false)。

describe('parseArray (通过 merge 的 object 分支)', () => {
    const parse = (raw: string): string[] => {
        const target: any = { LIST: [] as string[] };
        ConfigMerger.merge(target, { LIST: raw });
        return target.LIST;
    };

    it('逗号分隔', () => {
        expect(parse('a,b,c')).toEqual(['a', 'b', 'c']);
    });

    it('jSON 数组', () => {
        expect(parse('["a","b"]')).toEqual(['a', 'b']);
    });

    it('单引号数组(JSON 解析失败后按逗号拆)', () => {
        expect(parse('[\'a\',\'b\']')).toEqual(['a', 'b']);
    });

    it('数字数组转成字符串', () => {
        expect(parse('[1,2,3]')).toEqual(['1', '2', '3']);
    });

    it('首尾空白被 trim', () => {
        expect(parse('  a , b  ')).toEqual(['a', 'b']);
    });

    it('空串返回空数组', () => {
        expect(parse('')).toEqual([]);
    });

    it('空括号返回空数组', () => {
        expect(parse('[ ]')).toEqual([]);
    });

    it('单元素', () => {
        expect(parse('a')).toEqual(['a']);
    });

    it('元素内的引号被去掉', () => {
        expect(parse('"a","b"')).toEqual(['a', 'b']);
    });
});

describe('类型转换', () => {
    it('number: 字符串转整数', () => {
        const target: any = { N: 0 };
        ConfigMerger.merge(target, { N: '42' });
        expect(target.N).toBe(42);
    });

    it('number: 非法值得到 NaN(不静默变 0)', () => {
        const target: any = { N: 0 };
        ConfigMerger.merge(target, { N: 'abc' });
        expect(Number.isNaN(target.N)).toBe(true);
    });

    it('number: 浮点数被截断', () => {
        const target: any = { N: 0 };
        ConfigMerger.merge(target, { N: '3.9' });
        expect(target.N).toBe(3);
    });

    it('boolean: "true" -> true', () => {
        const target: any = { B: false };
        ConfigMerger.merge(target, { B: 'true' });
        expect(target.B).toBe(true);
    });

    it('boolean: "false" -> false', () => {
        const target: any = { B: true };
        ConfigMerger.merge(target, { B: 'false' });
        expect(target.B).toBe(false);
    });

    it('boolean: 传 true 而非字符串时直接赋值', () => {
        const target: any = { B: false };
        ConfigMerger.merge(target, { B: true });
        expect(target.B).toBe(true);
    });

    it('string: 原样保留', () => {
        const target: any = { S: '' };
        ConfigMerger.merge(target, { S: 'hello' });
        expect(target.S).toBe('hello');
    });

    it('object 非数组: JSON 解析', () => {
        const target: any = { O: {} };
        ConfigMerger.merge(target, { O: '{"a":1}' });
        expect(target.O).toEqual({ a: 1 });
    });

    it('object 非数组: JSON 非法时保留原值并记错误', () => {
        const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
        const target: any = { O: { keep: true } };
        ConfigMerger.merge(target, { O: 'not json' });
        expect(target.O).toEqual({ keep: true });
        expect(spy).toHaveBeenCalled();
        spy.mockRestore();
    });
});

describe('merge 的跳过规则', () => {
    it('target 里没有的 key 不新增', () => {
        const target: any = { A: 1 };
        ConfigMerger.merge(target, { A: '2', UNKNOWN: 'x' });
        expect(target.A).toBe(2);
        expect('UNKNOWN' in target).toBe(false);
    });

    it('exclude 里的 key 跳过', () => {
        const target: any = { A: 1, B: 2 };
        ConfigMerger.merge(target, { A: '9', B: '9' }, ['B']);
        expect(target.A).toBe(9);
        expect(target.B).toBe(2);
    });
});

describe('trim', () => {
    it('只保留 DEFINE_KEYS 里的键', () => {
        const source: any = { A: 1, B: 2, DEFINE_KEYS: ['A'] };
        const out = ConfigMerger.trim(source, []);
        expect(out).toHaveProperty('A');
        expect(out).toHaveProperty('DEFINE_KEYS');
        expect(out).not.toHaveProperty('B');
    });

    it('lock 里的键即使不在 DEFINE_KEYS 也被剔除', () => {
        const source: any = { A: 1, B: 2, DEFINE_KEYS: ['A', 'B'] };
        const out = ConfigMerger.trim(source, ['B']);
        expect(out).toHaveProperty('A');
        expect(out).not.toHaveProperty('B');
    });

    it('没有 DEFINE_KEYS 时返回空对象(白名单为空 => 全部剔除)', () => {
        const source: any = { A: 1 };
        const out = ConfigMerger.trim(source, []);
        expect(out).toEqual({});
    });
});
