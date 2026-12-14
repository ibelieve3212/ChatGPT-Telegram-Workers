import { LineDecoder, SSEDecoder, Stream } from './stream';

// stream.ts 是流式回复的唯一入口, 之前没有测试:
// SSE 分帧、UTF-8 跨 chunk 切分、[DONE]、finish_reason 都靠它。

function streamOf(chunks: string[], chunkDelayMs = 0): Response {
    const encoder = new TextEncoder();
    const body = new ReadableStream<Uint8Array>({
        async start(controller) {
            for (const chunk of chunks) {
                controller.enqueue(encoder.encode(chunk));
                if (chunkDelayMs) {
                    await new Promise(resolve => setTimeout(resolve, chunkDelayMs));
                }
            }
            controller.close();
        },
    });
    return new Response(body, { status: 200, headers: { 'content-type': 'text/event-stream' } });
}

async function collect(response: Response): Promise<{ data: any[]; finishReason: string | null }> {
    const stream = new Stream(response, new AbortController());
    const data: any[] = [];
    for await (const item of stream) {
        data.push(item);
    }
    return { data, finishReason: stream.status.finishReason };
}

const sse = (obj: unknown) => `data: ${JSON.stringify(obj)}\n\n`;

describe('lineDecoder 分行', () => {
    it('一行被切成两个 chunk 时能拼回来', () => {
        const decoder = new LineDecoder();
        expect(decoder.decode('data: {"a"')).toEqual([]);
        expect(decoder.decode(':1}\n\n')).toEqual(['data: {"a":1}', '', '']);
    });

    it('\r\n 与单独 \r 都算换行', () => {
        const decoder = new LineDecoder();
        expect(decoder.decode('a\r\nb\rc\n')).toEqual(['a', 'b', 'c', '']);
    });

    it('末尾 \r 跨 chunk 时不会被当成换行', () => {
        const decoder = new LineDecoder();
        expect(decoder.decode('abc\r')).toEqual([]);
        expect(decoder.decode('\ndef\n')).toEqual(['abc', 'def', '']);
    });

    it('多字节 UTF-8 被切在字符中间时不产生乱码', () => {
        const decoder = new LineDecoder();
        const bytes = new TextEncoder().encode('中文内容\n');
        // 把「中」的三个字节切开: 前 1 字节, 后 2 字节
        const first = decoder.decode(bytes.slice(0, 1));
        const second = decoder.decode(bytes.slice(1));
        const all = [...first, ...second].join('');
        expect(all).toBe('中文内容');
        expect(all).not.toContain('\uFFFD');
    });

    it('flush 吐出未闭合的尾部', () => {
        const decoder = new LineDecoder();
        decoder.decode('未完');
        expect(decoder.flush()).toEqual(['未完']);
        expect(decoder.flush()).toEqual([]);
    });
});

describe('sSEDecoder 解析', () => {
    it('累积多个 data 行, 空行时输出', () => {
        const decoder = new SSEDecoder();
        expect(decoder.decode('data: a')).toBeNull();
        expect(decoder.decode('data: b')).toBeNull();
        expect(decoder.decode('')).toEqual({ event: null, data: 'a\nb' });
    });

    it('注释行(: 开头)被忽略', () => {
        const decoder = new SSEDecoder();
        expect(decoder.decode(': keep-alive')).toBeNull();
        expect(decoder.decode('data: x')).toBeNull();
        expect(decoder.decode('')).toEqual({ event: null, data: 'x' });
    });

    it('event 字段被保留', () => {
        const decoder = new SSEDecoder();
        decoder.decode('event: ping');
        decoder.decode('data: {}');
        expect(decoder.decode('')).toEqual({ event: 'ping', data: '{}' });
    });

    it('没有冒号的整行当作字段名, 值为空', () => {
        const decoder = new SSEDecoder();
        decoder.decode('data:');
        expect(decoder.decode('')).toEqual({ event: null, data: '' });
    });
});

describe('stream 迭代', () => {
    it('正常解析多条 data 并在 [DONE] 处结束', async () => {
        const resp = streamOf([
            sse({ choices: [{ delta: { content: '你' } }] }),
            sse({ choices: [{ delta: { content: '好' } }] }),
            'data: [DONE]\n\n',
        ]);
        const { data } = await collect(resp);
        expect(data.map(d => d.choices[0].delta.content)).toEqual(['你', '好']);
    });

    it('finish_reason 出现后停止迭代', async () => {
        const resp = streamOf([
            sse({ choices: [{ delta: { content: 'a' } }] }),
            sse({ choices: [{ delta: {}, finish_reason: 'stop' }] }),
            sse({ choices: [{ delta: { content: '不该出现' } }] }),
        ]);
        const { data, finishReason } = await collect(resp);
        expect(finishReason).toBe('stop');
        expect(data.map(d => d.choices[0].delta.content)).toEqual(['a', undefined]);
    });

    it('畸形 JSON 只记错误, 不中断整条流', async () => {
        const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
        const resp = streamOf([
            sse({ choices: [{ delta: { content: '前' } }] }),
            'data: {不是合法 JSON}\n\n',
            sse({ choices: [{ delta: { content: '后' } }] }),
            'data: [DONE]\n\n',
        ]);
        const { data } = await collect(resp);
        expect(data.map(d => d.choices[0].delta.content)).toEqual(['前', '后']);
        expect(spy).toHaveBeenCalled();
        spy.mockRestore();
    });

    it('没有 body 时抛错', async () => {
        const stream = new Stream(new Response(null, { status: 200 }), new AbortController());
        await expect(async () => {
            for await (const _ of stream) {
                // 不应有输出
            }
        }).rejects.toThrow('no body');
    });
});

describe('stream 边界: chunk 切分位置', () => {
    it('\r\n 被切在两个 chunk 之间时不丢行', async () => {
        // 第一个 chunk 以 \r 结尾, 第二个以 \n 开头 —— 这是 SSE 最常见的坑
        const resp = streamOf([
            'data: {"choices":[{"delta":{"content":"前"}}]}\r\n\r',
            '\ndata: {"choices":[{"delta":{"content":"后"}}]}\r\n\r\n',
            'data: [DONE]\r\n\r\n',
        ]);
        const { data } = await collect(resp);
        expect(data.map(d => d.choices[0].delta.content)).toEqual(['前', '后']);
    });

    it('一个 chunk 里含多条完整事件', async () => {
        const resp = streamOf([
            sse({ choices: [{ delta: { content: '1' } }] }) + sse({ choices: [{ delta: { content: '2' } }] }),
            'data: [DONE]\n\n',
        ]);
        const { data } = await collect(resp);
        expect(data.map(d => d.choices[0].delta.content)).toEqual(['1', '2']);
    });

    it('data 行被切在 JSON 中间时仍能解析', async () => {
        const full = sse({ choices: [{ delta: { content: '完整' } }] });
        const cut = Math.floor(full.length / 2);
        const resp = streamOf([full.slice(0, cut), full.slice(cut), 'data: [DONE]\n\n']);
        const { data } = await collect(resp);
        expect(data.map(d => d.choices[0].delta.content)).toEqual(['完整']);
    });

    it('没有 [DONE] 也没有 finish_reason 时, 流结束即停止', async () => {
        const resp = streamOf([sse({ choices: [{ delta: { content: 'x' } }] })]);
        const { data, finishReason } = await collect(resp);
        expect(data).toHaveLength(1);
        expect(finishReason).toBeNull();
    });

    it('handler 抛错时中止底层请求', async () => {
        const controller = new AbortController();
        const encoder = new TextEncoder();
        const body = new ReadableStream<Uint8Array>({
            start(ctrl) {
                ctrl.enqueue(encoder.encode(sse({ choices: [{ delta: { content: 'a' } }] })));
                ctrl.enqueue(encoder.encode(sse({ choices: [{ delta: { content: 'b' } }] })));
                ctrl.close();
            },
        });
        const stream = new Stream(new Response(body, { status: 200 }), controller);
        // 消费方在第一条后 break: 生成器被 return(), finally 应执行
        // eslint-disable-next-line no-unreachable-loop -- 只消费一条正是本用例的目的
        for await (const _ of stream) {
            break;
        }
        // 未正常结束(既无 [DONE] 也无 finish_reason) => finally 里应中止
        expect(controller.signal.aborted).toBe(true);
    });
});

describe('stream 收尾: 不应误中止', () => {
    it('遇到 finish_reason 正常结束时, 不 abort 底层请求', async () => {
        const controller = new AbortController();
        const encoder = new TextEncoder();
        const body = new ReadableStream<Uint8Array>({
            start(ctrl) {
                ctrl.enqueue(encoder.encode(sse({ choices: [{ delta: { content: 'a' } }] })));
                ctrl.enqueue(encoder.encode(sse({ choices: [{ delta: {}, finish_reason: 'stop' }] })));
                ctrl.close();
            },
        });
        const stream = new Stream(new Response(body, { status: 200 }), controller);
        for await (const _ of stream) {
            // 消费完
        }
        // finish_reason 已设置 => finally 不应 abort
        expect(controller.signal.aborted).toBe(false);
        expect(stream.status.finishReason).toBe('stop');
    });

    it('遇到 [DONE] 正常结束时, 不 abort 底层请求', async () => {
        const controller = new AbortController();
        const encoder = new TextEncoder();
        const body = new ReadableStream<Uint8Array>({
            start(ctrl) {
                ctrl.enqueue(encoder.encode('data: [DONE]\n\n'));
                ctrl.close();
            },
        });
        const stream = new Stream(new Response(body, { status: 200 }), controller);
        for await (const _ of stream) {
            // 消费完
        }
        expect(controller.signal.aborted).toBe(false);
        expect(stream.status.done).toBe(true);
    });

    it('流自然结束(无 [DONE] 无 finish_reason)时会 abort, 这是预期行为', async () => {
        const controller = new AbortController();
        const encoder = new TextEncoder();
        const body = new ReadableStream<Uint8Array>({
            start(ctrl) {
                ctrl.enqueue(encoder.encode(sse({ choices: [{ delta: { content: 'a' } }] })));
                ctrl.close();
            },
        });
        const stream = new Stream(new Response(body, { status: 200 }), controller);
        for await (const _ of stream) {
            // 消费完
        }
        // 上游没给结束标记 => 视为异常收尾, 释放连接
        expect(controller.signal.aborted).toBe(true);
    });
});
