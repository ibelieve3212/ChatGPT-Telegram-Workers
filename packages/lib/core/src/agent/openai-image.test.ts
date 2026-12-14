import type { AgentUserConfig } from '#/config';
import { Dalle } from './openai';
import { getImageGenerationTimeoutMs } from './request';

// 由魔数生成的合法最小图片 base64 (首字符决定 MIME 探测结果)
// JPEG: ff d8 ff e0 → base64 首字符 '/' → image/jpeg
const MINIMAL_JPEG_B64 = Buffer.from([
    0xFF,
    0xD8,
    0xFF,
    0xE0,
    0x00,
    0x10,
    0x4A,
    0x46,
    0x49,
    0x46,
    0x00,
    0x01,
    0xFF,
    0xD9,
]).toString('base64');
// PNG: 89 50 4e 47 → 'iVBOR' → image/png
const MINIMAL_PNG_B64 = Buffer.from([
    0x89,
    0x50,
    0x4E,
    0x47,
    0x0D,
    0x0A,
    0x1A,
    0x0A,
    0x00,
    0x00,
    0x00,
    0x0D,
    0x49,
    0x48,
    0x44,
    0x52,
]).toString('base64');
// WebP: 52 49 46 46 (RIFF) → 'UklGR' → image/webp
const MINIMAL_WEBP_B64 = Buffer.from([
    0x52,
    0x49,
    0x46,
    0x46,
    0x24,
    0x00,
    0x00,
    0x00,
    0x57,
    0x45,
    0x42,
    0x50,
]).toString('base64');

describe('dalle image agent', () => {
    const originalFetch = global.fetch;
    const fetchMock = jest.fn();

    const mockContext: AgentUserConfig = {
        IMAGE_API_BASE: 'https://api.example.com/v1',
        IMAGE_API_KEY: 'test-key',
        IMAGE_MODEL: 'gpt-image-2',
        IMAGE_SIZE: '1024x1024',
    } as any;

    const dalle = new Dalle();

    const mockResponse = (body: unknown, status = 200): Pick<Response, 'ok' | 'status' | 'text'> => ({
        ok: status >= 200 && status < 300,
        status,
        text: async () => JSON.stringify(body),
    });

    const mockTextResponse = (body: string, status: number): Pick<Response, 'ok' | 'status' | 'text'> => ({
        ok: status >= 200 && status < 300,
        status,
        text: async () => body,
    });

    beforeAll(() => {
        global.fetch = fetchMock as unknown as typeof fetch;
    });

    afterAll(() => {
        global.fetch = originalFetch;
    });

    beforeEach(() => {
        fetchMock.mockReset();
    });

    describe('generations (b64_json 兼容)', () => {
        it('decodes b64_json to a JPEG Blob (免费中转渠道格式)', async () => {
            fetchMock.mockResolvedValueOnce(mockResponse({ data: [{ b64_json: MINIMAL_JPEG_B64 }] }));
            const result = await dalle.request('a red circle', mockContext);
            const [url, init] = fetchMock.mock.calls[0];
            expect(url).toBe('https://api.example.com/v1/images/generations');
            expect(init.method).toBe('POST');
            expect(JSON.parse(init.body)).toEqual({
                prompt: 'a red circle',
                n: 1,
                size: '1024x1024',
                model: 'gpt-image-2',
            });
            expect(result).toBeInstanceOf(Blob);
            expect((result as Blob).type).toBe('image/jpeg');
            const buffer = await (result as Blob).arrayBuffer();
            expect(new Uint8Array(buffer)[0]).toBe(0xFF); // JPEG 魔数
            expect(new Uint8Array(buffer)[1]).toBe(0xD8);
        });

        it('decodes PNG b64_json with auto-detected MIME', async () => {
            fetchMock.mockResolvedValueOnce(mockResponse({ data: [{ b64_json: MINIMAL_PNG_B64 }] }));
            const result = await dalle.request('png', mockContext);
            expect((result as Blob).type).toBe('image/png');
            expect(result).toBeInstanceOf(Blob);
        });

        it('decodes WebP b64_json with auto-detected MIME', async () => {
            fetchMock.mockResolvedValueOnce(mockResponse({ data: [{ b64_json: MINIMAL_WEBP_B64 }] }));
            const result = await dalle.request('webp', mockContext);
            expect((result as Blob).type).toBe('image/webp');
            expect(result).toBeInstanceOf(Blob);
        });

        it('falls back to official url format when b64_json missing (DALL-E 3 官方格式)', async () => {
            fetchMock.mockResolvedValueOnce(mockResponse({ data: [{ url: 'https://example.com/generated.jpg' }] }));
            const result = await dalle.request('blue sky', mockContext);
            expect(result).toBe('https://example.com/generated.jpg');
        });

        it('rejects data URI url (Telegram 不接受 data URI, 诚实报错)', async () => {
            fetchMock.mockResolvedValueOnce(mockResponse({ data: [{ url: 'data:image/jpeg;base64,aaaa' }] }));
            await expect(dalle.request('x', mockContext)).rejects.toThrow('Image API returned neither b64_json nor a usable url');
        });

        it('propagates API error message', async () => {
            fetchMock.mockResolvedValueOnce(mockResponse({ error: { message: 'Invalid model' } }, 400));
            await expect(dalle.request('x', mockContext)).rejects.toThrow('Invalid model');
        });

        it('reports only HTTP status for non-JSON responses (脱敏, 不泄露 URL 和正文)', async () => {
            fetchMock.mockResolvedValueOnce(mockTextResponse('<!DOCTYPE html><html>Not Found</html>', 404));
            await expect(dalle.request('x', mockContext)).rejects.toThrow(
                'Image API error: HTTP 404 (non-JSON response)',
            );
        });

        it('reports only HTTP status on non-ok JSON without error message (脱敏)', async () => {
            fetchMock.mockResolvedValueOnce(mockResponse({ foo: 'bar' }, 503));
            await expect(dalle.request('x', mockContext)).rejects.toThrow('Image API error: HTTP 503');
        });

        it('removes trailing slashes from IMAGE_API_BASE', async () => {
            fetchMock.mockResolvedValueOnce(mockResponse({ data: [{ b64_json: MINIMAL_JPEG_B64 }] }));
            await dalle.request('x', { ...mockContext, IMAGE_API_BASE: 'https://api.example.com/v1/' });
            expect(fetchMock.mock.calls[0][0]).toBe('https://api.example.com/v1/images/generations');
        });
    });

    it.each([false, true])('生图和改图等待正文时均受超时限制，编辑模式=%s', async (editing) => {
        jest.useFakeTimers();
        try {
            fetchMock.mockImplementation(async (_url, init) => new Response(new ReadableStream({
                start(controller) {
                    init.signal.addEventListener('abort', () => controller.error(new Error('aborted')));
                },
            })));
            const request = dalle.request('等待', mockContext, editing ? new Blob(['图']) : undefined);
            const assertion = expect(request).rejects.toThrow('Image API request timeout');
            // 生图有独立的超时预算(下限 180s), 不再是聊天预算
            await jest.advanceTimersByTimeAsync(getImageGenerationTimeoutMs());
            await assertion;
        } finally { jest.useRealTimers(); }
    });

    describe('edits (图生图 二次编辑)', () => {
        const sourceBlob = new Blob([new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0])], { type: 'image/jpeg' });

        it('传了底图时走 multipart /images/edits', async () => {
            fetchMock.mockResolvedValueOnce(mockResponse({ data: [{ b64_json: MINIMAL_PNG_B64 }] }));
            const result = await dalle.request('把苹果变成绿色', mockContext, sourceBlob);
            const [url, init] = fetchMock.mock.calls[0];
            expect(url).toBe('https://api.example.com/v1/images/edits');
            expect(init.method).toBe('POST');
            // multipart boundary 由 FormData 自动生成, 不能手动带 JSON Content-Type
            expect(init.headers['Content-Type']).toBeUndefined();
            expect(init.headers.Authorization).toBe('Bearer test-key');
            expect(init.body).toBeInstanceOf(FormData);
            const form = init.body as FormData;
            expect(form.get('prompt')).toBe('把苹果变成绿色');
            expect(form.get('model')).toBe('gpt-image-2');
            expect(form.get('size')).toBe('1024x1024');
            const image = form.get('image') as File;
            expect(image).not.toBeNull();
            expect(image.type).toBe('image/jpeg');
            expect(result).toBeInstanceOf(Blob);
            expect((result as Blob).type).toBe('image/png');
        });

        it('多张底图时用 image[] 字段逐个上传', async () => {
            const jpeg = new Blob([new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0])], { type: 'image/jpeg' });
            const png = new Blob([new Uint8Array([0x89, 0x50, 0x4E, 0x47])], { type: 'image/png' });
            fetchMock.mockResolvedValueOnce(mockResponse({ data: [{ b64_json: MINIMAL_PNG_B64 }] }));
            await dalle.request('把这两张图合并', mockContext, [jpeg, png]);
            const [url, init] = fetchMock.mock.calls[0];
            expect(url).toBe('https://api.example.com/v1/images/edits');
            const form = init.body as FormData;
            const images = form.getAll('image[]') as File[];
            expect(images.length).toBe(2);
            expect(images[0].type).toBe('image/jpeg');
            expect(images[1].type).toBe('image/png');
            expect(form.get('image')).toBeNull();
            expect(form.get('prompt')).toBe('把这两张图合并');
        });

        it('不传底图时依然走 JSON /images/generations', async () => {
            fetchMock.mockResolvedValueOnce(mockResponse({ data: [{ b64_json: MINIMAL_JPEG_B64 }] }));
            await dalle.request('a cat', mockContext);
            const [url, init] = fetchMock.mock.calls[0];
            expect(url).toBe('https://api.example.com/v1/images/generations');
            expect(typeof init.body).toBe('string');
            expect(init.headers['Content-Type']).toBe('application/json');
        });

        it('编辑接口报错时透传上游错误消息', async () => {
            fetchMock.mockResolvedValueOnce(mockResponse({ error: { message: 'image too large' } }, 400));
            await expect(dalle.request('x', mockContext, sourceBlob)).rejects.toThrow('image too large');
        });
    });
});
