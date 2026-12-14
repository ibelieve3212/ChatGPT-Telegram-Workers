import { interpolate } from './interpolate';

describe('interpolate', () => {
    it('基本变量插值', () => {
        const template = 'Hello, {{name}}!';
        const data = { name: 'Alice' };
        expect(interpolate(template, data)).toBe('Hello, Alice!');
    });

    it('嵌套对象属性插值', () => {
        const template = '{{user.name}} is {{user.age}} years old.';
        const data = { user: { name: 'Bob', age: 30 } };
        expect(interpolate(template, data)).toBe('Bob is 30 years old.');
    });

    it('数组索引插值', () => {
        const template = 'The first item is {{items[0]}}.';
        const data = { items: ['apple', 'banana', 'cherry'] };
        expect(interpolate(template, data)).toBe('The first item is apple.');
    });

    it('条件语句', () => {
        const template = '{{#if isAdmin}}Admin{{#else}}User{{/if}}';
        const data1 = { isAdmin: true };
        const data2 = { isAdmin: false };
        expect(interpolate(template, data1)).toBe('Admin');
        expect(interpolate(template, data2)).toBe('User');
    });

    it('循环语句', () => {
        const template = '<ul>{{#each item in items}}<li>{{item}}</li>{{/each}}</ul>';
        const data = { items: ['a', 'b', 'c'] };
        expect(interpolate(template, data)).toBe('<ul><li>a</li><li>b</li><li>c</li></ul>');
    });
    it('当前上下文插值', () => {
        const template = '{{#each item in items}}{{.}},{{/each}}';
        const data = { items: [1, 2, 3] };
        expect(interpolate(template, data)).toBe('1,2,3,');
    });
    it('不存在的变量处理', () => {
        const template = 'Hello, {{name}}!';
        const data = {};
        expect(interpolate(template, data)).toBe('Hello, {{name}}!');
    });
    it('复杂模板', () => {
        const template = `
  <b>{{title}}</b>
  <b>
  {{#each item in items}}
    {{#each:item i in item}}
      {{ i.value }}
      {{#if i.enable}}
        {{#if:sub i.subEnable}}
          sub enable
        {{#else:sub}}
          sub disable
        {{/if:sub}}
      {{#else}}
        disable
      {{/if}}
    {{/each:item}}
  {{/each}}
  </b>
`;
        const data = {
            title: 'hello',
            items: [
                [
                    { value: 'a', enable: true, sub: { subEnable: true } },
                    { value: 'b', enable: false, sub: { subEnable: false } },
                ],
                [
                    { value: 'c', enable: true, sub: { subEnable: false } },
                    { value: 'd', enable: false, sub: { subEnable: true } },
                ],
            ],
        };
        console.log(interpolate(template, data));
    });
});

describe('formatter 在循环内的传递', () => {
    it('循环体内的变量也要经过 formatter', () => {
        const data = { items: [{ name: 'a' }, { name: 'b' }] };
        const out = interpolate('{{#each item in items}}{{item.name}}{{/each}}', data, v => `<${v}>`);
        expect(out).toBe('<a><b>');
    });

    it('循环内与循环外的 formatter 行为一致', () => {
        const data = { items: [{ n: 1 }], single: 9 };
        const fmt = (v: any) => `[${v}]`;
        expect(interpolate('{{single}}', data, fmt)).toBe('[9]');
        expect(interpolate('{{#each item in items}}{{item.n}}{{/each}}', data, fmt)).toBe('[1]');
    });

    it('嵌套循环每一层都透传 formatter', () => {
        const data = { outer: [{ inner: [{ v: 'x' }] }] };
        const out = interpolate(
            '{{#each o in outer}}{{#each i in o.inner}}{{i.v}}{{/each}}{{/each}}',
            data,
            v => `(${v})`,
        );
        expect(out).toBe('(x)');
    });
});

describe('对象值不退化', () => {
    it('{{.}} 拿到对象时输出 JSON 而不是 [object Object]', () => {
        const data = { items: [{ a: 1 }] };
        const out = interpolate('{{#each item in items}}{{.}}{{/each}}', data);
        expect(out).toBe('{"a":1}');
        expect(out).not.toContain('[object Object]');
    });

    it('普通对象变量也走 JSON', () => {
        const data = { obj: { k: 'v' } };
        expect(interpolate('{{obj}}', data)).toBe('{"k":"v"}');
    });

    it('数组值走 JSON', () => {
        const data = { arr: [1, 2] };
        expect(interpolate('{{arr}}', data)).toBe('[1,2]');
    });

    it('循环里的 formatter 优先于 JSON 序列化', () => {
        const data = { items: [{ a: 1 }] };
        const out = interpolate('{{#each item in items}}{{.}}{{/each}}', data, () => 'FMT');
        expect(out).toBe('FMT');
    });
});

describe('同类型嵌套(以前非贪婪正则会截断)', () => {
    it('each 套 each', () => {
        const data = { outer: [{ inner: [{ v: 'x' }, { v: 'y' }] }] };
        expect(interpolate('{{#each o in outer}}{{#each i in o.inner}}{{i.v}}{{/each}}{{/each}}', data)).toBe('xy');
    });

    it('if 套 if', () => {
        expect(interpolate('{{#if a}}{{#if b}}AB{{/if}}{{/if}}', { a: true, b: true })).toBe('AB');
    });

    it('外层为假时内层不渲染', () => {
        expect(interpolate('{{#if a}}{{#if b}}AB{{/if}}{{/if}}', { a: false, b: true })).toBe('');
    });

    it('if 套 each', () => {
        const data = { list: [{ v: 'a' }, { v: 'b' }] };
        expect(interpolate('{{#if list}}{{#each x in list}}{{x.v}}{{/each}}{{/if}}', data)).toBe('ab');
    });

    it('each 套 if 套 each', () => {
        const data = { groups: [{ items: [{ n: 1 }] }, { items: [{ n: 2 }] }] };
        const tpl = '{{#each g in groups}}{{#if g.items}}{{#each it in g.items}}{{it.n}}{{/each}}{{/if}}{{/each}}';
        expect(interpolate(tpl, data)).toBe('12');
    });

    it('三层 each 嵌套', () => {
        const data = { a: [{ b: [{ c: [{ v: 'z' }] }] }] };
        const tpl = '{{#each x in a}}{{#each y in x.b}}{{#each z in y.c}}{{z.v}}{{/each}}{{/each}}{{/each}}';
        expect(interpolate(tpl, data)).toBe('z');
    });
});
