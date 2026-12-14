import { extraBase64DataFromBase64URI, imageToBase64String, renderBase64DataURI } from './index';

// 图片 -> base64 转换, 供 base64 传输模式使用。
// 关键点: 大图不能栈溢出(Workers 里会表现成 'The operation was aborted')。

const JPEG_B64 = '/9j/4AAQSkZJRgABAQAAAQABAAD';
const PNG_B64 = 'iVBORw0KGgoAAAANSUhEUg';
const WEBP_B64 = 'UklGRiQAAABXRUJQ';

function mockFetchB64(b64: string) {
    // 把 base64 还原成字节, 模拟 Telegram 返回图片
    const binary = atob(b64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    (globalThis as any).fetch = jest.fn(async () => new Response(bytes, {
        status: 200,
        headers: { 'content-type': 'image/jpeg' },
    }));
}

beforeEach(() => {
    jest.restoreAllMocks();
});

describe('格式探测', () => {
    it('jPEG 首字符 / -> image/jpeg', async () => {
        mockFetchB64(JPEG_B64);
        const r = await imageToBase64String('https://example.com/a.jpg');
        expect(r.format).toBe('image/jpeg');
        // 往返后仍是合法 base64 且非空
        expect(r.data.length).toBeGreaterThan(0);
        expect(r.data.charAt(0)).toBe('/');
    });

    it('pNG 首字符 i -> image/png', async () => {
        mockFetchB64(PNG_B64);
        const r = await imageToBase64String('https://example.com/a.png');
        expect(r.format).toBe('image/png');
    });

    it('webP 首字符 U -> image/webp', async () => {
        mockFetchB64(WEBP_B64);
        const r = await imageToBase64String('https://example.com/a.webp');
        expect(r.format).toBe('image/webp');
    });

    it('gIF 等不支持的格式明确报错, 不静默发错格式', async () => {
        const GIF_B64 = 'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
        mockFetchB64(GIF_B64);
        await expect(imageToBase64String('https://example.com/a.gif')).rejects.toThrow('Unsupported image format');
    });
});

describe('大图不栈溢出', () => {
    it('300KB 图片能正常编码', async () => {
        // 构造 300KB 的假 JPEG: 首字节让 base64 以 / 开头
        const size = 300 * 1024;
        const bytes = new Uint8Array(size);
        bytes[0] = 0xFF;
        bytes[1] = 0xD8;
        bytes[2] = 0xFF;
        bytes[3] = 0xE0;
        (globalThis as any).fetch = jest.fn(async () => new Response(bytes, { status: 200 }));
        const r = await imageToBase64String('https://example.com/big.jpg');
        expect(r.format).toBe('image/jpeg');
        expect(r.data.length).toBeGreaterThan(0);
        // base64 长度约等于原始大小的 4/3
        expect(r.data.length).toBeGreaterThan(size * 1.3);
    });
});

describe('缓存', () => {
    it('同一 url 第二次不再 fetch', async () => {
        mockFetchB64(JPEG_B64);
        await imageToBase64String('https://example.com/cached.jpg');
        const firstCalls = ((globalThis as any).fetch as jest.Mock).mock.calls.length;
        await imageToBase64String('https://example.com/cached.jpg');
        expect(((globalThis as any).fetch as jest.Mock).mock.calls.length).toBe(firstCalls);
    });
});

describe('dataURI 拼装与拆解', () => {
    it('renderBase64DataURI 拼出标准格式', () => {
        expect(renderBase64DataURI({ format: 'image/png', data: 'abc' })).toBe('data:image/png;base64,abc');
    });

    it('extraBase64DataFromBase64URI 能拆回来', () => {
        const out = extraBase64DataFromBase64URI('data:image/png;base64,abc');
        expect(out).toEqual({ format: 'image/png', data: 'abc' });
    });
});
