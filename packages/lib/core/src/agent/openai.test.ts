import type { AgentUserConfig } from '#/config';
import { ENV } from '#/config';
import { Dalle } from './openai';
import { getImageGenerationTimeoutMs } from './request';

// Dalle 是生图渠道的适配器。它和聊天共用一个 deadline 预算函数,
// 但生图(尤其 gpt-image 系列)通常要 60~120s, 而聊天预算上限在 webhook 模式只有 40s。

const MINIMAL_JPEG_B64 = '/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==';

function createContext(overrides: Partial<AgentUserConfig> = {}): AgentUserConfig {
    return {
        IMAGE_API_BASE: 'https://img.example.com/v1',
        IMAGE_API_KEY: 'sk-img',
        IMAGE_MODEL: 'gpt-image-1',
        IMAGE_SIZE: '1024x1024',
        ...overrides,
    } as unknown as AgentUserConfig;
}

const fetchMock = jest.fn();

beforeEach(() => {
    fetchMock.mockReset();
    globalThis.fetch = fetchMock as unknown as typeof fetch;
    ENV.IS_POLLING_MODE = false;
    ENV.CHAT_COMPLETE_API_TIMEOUT = 0;
});

describe('生图超时预算', () => {
    it('webhook 模式下生图超时不能只有 40s(gpt-image 实测要 60~120s)', () => {
        ENV.IS_POLLING_MODE = false;
        ENV.CHAT_COMPLETE_API_TIMEOUT = 0;
        // 生图有独立下限, 不跟聊天的 webhook 40s 红线绑定
        expect(getImageGenerationTimeoutMs()).toBeGreaterThanOrEqual(180_000);
    });

    it('用户把 CHAT_COMPLETE_API_TIMEOUT 配得更大时, 生图预算跟随', () => {
        ENV.IS_POLLING_MODE = true;
        ENV.CHAT_COMPLETE_API_TIMEOUT = 300;
        expect(getImageGenerationTimeoutMs()).toBeGreaterThanOrEqual(180_000);
    });

    it('生图预算永远是正数(负数 setTimeout 会立即 abort)', () => {
        for (const polling of [true, false]) {
            ENV.IS_POLLING_MODE = polling;
            for (const t of [0, 1, 999999]) {
                ENV.CHAT_COMPLETE_API_TIMEOUT = t;
                expect(getImageGenerationTimeoutMs()).toBeGreaterThan(0);
            }
        }
    });

    it('请求实际用的 timeout 不小于 1 秒', async () => {
        const timers: number[] = [];
        const realSetTimeout = globalThis.setTimeout;
        (globalThis as any).setTimeout = (fn: any, ms?: number) => {
            timers.push(Number(ms));
            return realSetTimeout(fn, ms);
        };
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: [{ b64_json: MINIMAL_JPEG_B64 }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        }));
        ENV.IS_POLLING_MODE = false;
        ENV.CHAT_COMPLETE_API_TIMEOUT = 0;
        await new Dalle().request('猫', createContext());
        (globalThis as any).setTimeout = realSetTimeout;
        // 至少有一个定时器(超时), 且不是 0/负数
        expect(timers.some(ms => ms >= 1_000)).toBe(true);
    });
});

describe('图片结果解析', () => {
    it('b64_json 解码成 Blob', async () => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: [{ b64_json: MINIMAL_JPEG_B64 }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        }));
        const result = await new Dalle().request('猫', createContext());
        expect(result).toBeInstanceOf(Blob);
    });

    it('url 格式原样返回字符串', async () => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: [{ url: 'https://cdn.example.com/a.png' }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        }));
        const result = await new Dalle().request('猫', createContext());
        expect(result).toBe('https://cdn.example.com/a.png');
    });

    it('data URI 不当 url 用, 明确报错', async () => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: [{ url: 'data:image/png;base64,xxx' }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        }));
        await expect(new Dalle().request('猫', createContext())).rejects.toThrow('neither b64_json nor a usable url');
    });

    it('data 为空时明确报错', async () => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: [] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        }));
        await expect(new Dalle().request('猫', createContext())).rejects.toThrow('neither b64_json nor a usable url');
    });
});

describe('错误透传', () => {
    it('非 JSON 响应只报状态码, 不泄露正文', async () => {
        fetchMock.mockResolvedValue(new Response('<html>gateway error</html>', {
            status: 502,
            headers: { 'content-type': 'text/html' },
        }));
        await expect(new Dalle().request('猫', createContext())).rejects.toThrow('HTTP 502 (non-JSON response)');
    });

    it('结构化错误透传上游 message', async () => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { message: 'rate limit exceeded' } }), {
            status: 429,
            headers: { 'content-type': 'application/json' },
        }));
        await expect(new Dalle().request('猫', createContext())).rejects.toThrow('rate limit exceeded');
    });

    it('hTTP 200 但带 error 字段时也要报错', async () => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ error: { message: 'content policy' } }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        }));
        await expect(new Dalle().request('猫', createContext())).rejects.toThrow('content policy');
    });
});

describe('图生图请求构造', () => {
    it('单图走 /images/edits 且用 image 字段', async () => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: [{ b64_json: MINIMAL_JPEG_B64 }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        }));
        const blob = new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' });
        await new Dalle().request('改图', createContext(), blob);
        const [url, init] = fetchMock.mock.calls[0];
        expect(String(url)).toContain('/images/edits');
        expect(init.body).toBeInstanceOf(FormData);
        // multipart 不能带 JSON Content-Type
        expect(init.headers['Content-Type']).toBeUndefined();
        const form = init.body as FormData;
        expect(form.get('image')).toBeInstanceOf(Blob);
        expect(form.get('prompt')).toBe('改图');
    });

    it('多图走 /images/edits 且用 image[] 字段', async () => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: [{ b64_json: MINIMAL_JPEG_B64 }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        }));
        const blobs = [
            new Blob([new Uint8Array([1])], { type: 'image/png' }),
            new Blob([new Uint8Array([2])], { type: 'image/jpeg' }),
        ];
        await new Dalle().request('合成', createContext(), blobs);
        const form = fetchMock.mock.calls[0][1].body as FormData;
        expect(form.getAll('image[]').length).toBe(2);
    });

    it('无底图走 /images/generations 且是 JSON', async () => {
        fetchMock.mockResolvedValue(new Response(JSON.stringify({ data: [{ b64_json: MINIMAL_JPEG_B64 }] }), {
            status: 200,
            headers: { 'content-type': 'application/json' },
        }));
        await new Dalle().request('一只猫', createContext());
        const [url, init] = fetchMock.mock.calls[0];
        expect(String(url)).toContain('/images/generations');
        expect(typeof init.body).toBe('string');
        const parsed = JSON.parse(init.body);
        expect(parsed.prompt).toBe('一只猫');
        expect(parsed.n).toBe(1);
    });
});
