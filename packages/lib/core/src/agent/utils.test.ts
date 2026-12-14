import { convertStringToResponseMessages, extractImageContent, extractTextContent } from './utils';

// extractImageContent 决定图片以 url 还是 base64 形式发给模型。
// 判错会导致图片损坏(data URI 被当裸 base64 再拼一次前缀)。

describe('extractImageContent', () => {
    it('uRL 对象', () => {
        const r = extractImageContent(new URL('https://example.com/a.jpg'));
        expect(r).toEqual({ url: 'https://example.com/a.jpg' });
    });

    it('http 字符串当 url', () => {
        expect(extractImageContent('https://example.com/a.jpg')).toEqual({ url: 'https://example.com/a.jpg' });
    });

    it('裸 base64 原样返回', () => {
        expect(extractImageContent('iVBORw0KGgo')).toEqual({ base64: 'iVBORw0KGgo' });
    });

    it('data URI 拆出 payload, 不把整串当 base64', () => {
        const r = extractImageContent('data:image/png;base64,iVBORw0KGgo');
        expect(r).toEqual({ base64: 'iVBORw0KGgo', mimeType: 'image/png' });
        // 关键: 不能把 "data:image/png;base64," 前缀留在 payload 里
        expect(r.base64).not.toContain('data:');
    });

    it('非 base64 的 data URI(如 svg)当 url 原样交出去', () => {
        const svg = 'data:image/svg+xml,<svg></svg>';
        const r = extractImageContent(svg);
        expect(r).toEqual({ url: svg });
    });

    it('空字符串当作空 base64(不抛错)', () => {
        expect(extractImageContent('')).toEqual({ base64: '' });
    });

    it('uint8Array 转 base64', () => {
        const r = extractImageContent(new Uint8Array([0xFF, 0xD8, 0xFF]));
        expect(r.base64).toBeTruthy();
        expect(r.base64!.charAt(0)).toBe('/');
    });
});

describe('extractTextContent', () => {
    it('字符串内容直接返回', () => {
        expect(extractTextContent({ role: 'user', content: 'hello' } as any)).toBe('hello');
    });

    it('数组内容只拼接 text 段', () => {
        const item = {
            role: 'user',
            content: [
                { type: 'text', text: 'a' },
                { type: 'image', image: 'x' },
                { type: 'text', text: 'b' },
            ],
        } as any;
        expect(extractTextContent(item)).toBe('ab');
    });

    it('无内容返回空串', () => {
        expect(extractTextContent({ role: 'user' } as any)).toBe('');
    });
});

describe('convertStringToResponseMessages', () => {
    it('字符串转成 responses 数组', async () => {
        const r = await convertStringToResponseMessages('hello');
        expect(r.text).toBe('hello');
        expect(r.responses).toEqual([{ role: 'assistant', content: 'hello' }]);
    });

    it('接受 Promise', async () => {
        const r = await convertStringToResponseMessages(Promise.resolve('async'));
        expect(r.text).toBe('async');
    });
});
