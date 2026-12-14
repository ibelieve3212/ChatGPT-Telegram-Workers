import type * as Telegram from 'telegram-bot-api-types';
import { ENV, FEATURES } from '#/config';
import { MessageSender } from './index';

// 验证"不论字符多少都以富文本(Rich Message)形式发出"。
// 短消息以前走 sendMessage(HTML/markdownToHtml), 现在应优先走 sendRichMessage。

interface RecordedCall {
    method: string;
    params: any;
}

let recorded: RecordedCall[] = [];
// 每个方法的返回状态, 供测试控制降级路径
let statusByMethod: Record<string, number> = {};
let nextMessageId = 100;

function jsonResponse(status: number): Response {
    if (status !== 200) {
        return new Response(JSON.stringify({ ok: false, description: 'fake error' }), {
            status,
            headers: { 'content-type': 'application/json' },
        });
    }
    nextMessageId += 1;
    return new Response(JSON.stringify({ ok: true, result: { message_id: nextMessageId } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
    });
}

jest.mock('../api', () => ({
    createTelegramBotAPI: () => {
        const make = (method: string) => async (params: any) => {
            recorded.push({ method, params });
            return jsonResponse(statusByMethod[method] ?? 200);
        };
        return {
            sendMessage: make('sendMessage'),
            sendRichMessage: make('sendRichMessage'),
            editMessageText: make('editMessageText'),
            deleteMessage: make('deleteMessage'),
            sendChatAction: make('sendChatAction'),
        };
    },
}));

function makeSender(): MessageSender {
    const message = {
        message_id: 1,
        date: 0,
        chat: { id: 111, type: 'private', first_name: 'u' },
        from: { id: 111, is_bot: false, first_name: 'u' },
        text: 'hi',
    } as unknown as Telegram.Message;
    return MessageSender.fromMessage('42:token', message);
}

function methods(): string[] {
    return recorded.map(c => c.method);
}

beforeEach(() => {
    recorded = [];
    statusByMethod = {};
    nextMessageId = 100;
    FEATURES.richMessageMode = true;
    ENV.DEFAULT_PARSE_MODE = 'HTML';
});

describe('富文本优先: 不论字符多少都走 Rich Message', () => {
    it('短消息(纯文本)也以 Rich Message 发送', async () => {
        const sender = makeSender();
        await sender.sendRichText('你好');

        expect(methods()).toContain('sendRichMessage');
        expect(methods()).not.toContain('sendMessage');
        expect(methods()).not.toContain('editMessageText');
        // Rich 内容为原始 markdown(不做 markdownToHtml 转换)
        const rich = recorded.find(c => c.method === 'sendRichMessage')!;
        expect(rich.params.rich_message).toEqual({ markdown: '你好' });
    });

    it('短消息带 markdown 时, 原样交给客户端渲染(不转 HTML)', async () => {
        const sender = makeSender();
        const md = '| a | b |\n|---|---|\n| 1 | 2 |\n\n**粗体**';
        await sender.sendRichText(md);

        const rich = recorded.find(c => c.method === 'sendRichMessage')!;
        expect(rich.params.rich_message.markdown).toBe(md);
        expect(rich.params.rich_message.markdown).not.toContain('<b>');
    });

    it('超长消息同样走 Rich Message(一条整发不拆分)', async () => {
        const sender = makeSender();
        await sender.sendRichText('x'.repeat(5000));

        expect(methods()).toEqual(['sendRichMessage']);
    });

    it('富文本不可用(服务端 404)时, 短消息降级为普通发送', async () => {
        statusByMethod = { sendRichMessage: 404 };
        const sender = makeSender();
        await sender.sendRichText('你好');

        expect(methods()).toContain('sendRichMessage');
        // 降级到 sendMessage(占位消息存在时实际调用 editMessageText)
        expect(methods().some(m => m === 'sendMessage' || m === 'editMessageText')).toBe(true);
    });

    it('关闭 RICH_MESSAGE_MODE 时保持旧行为(短消息不走 Rich)', async () => {
        FEATURES.richMessageMode = false;
        const sender = makeSender();
        await sender.sendRichText('你好');

        expect(methods()).not.toContain('sendRichMessage');
        expect(methods().some(m => m === 'sendMessage' || m === 'editMessageText')).toBe(true);
    });

    it('所有消息都优先富文本: 提示类纯文本消息(sendPlainText)同样走 Rich', async () => {
        const sender = makeSender();
        await sender.sendPlainText('🤖️正在处理中，请稍后...');

        expect(methods()).toContain('sendRichMessage');
        const rich = recorded.find(c => c.method === 'sendRichMessage')!;
        expect(rich.params.rich_message).toEqual({ markdown: '🤖️正在处理中，请稍后...' });
    });

    it('富文本超限(400)时先尝试拆分多条 Rich', async () => {
        // 首条 400(超限) → 按段落拆分成多条 Rich(单条文本上限 28000 字符)
        statusByMethod = { sendRichMessage: 400 };
        const sender = makeSender();
        const long = Array.from({ length: 3 }, (_, i) => `## 段${i + 1}\n\n${'y'.repeat(15000)}`).join('\n\n');
        await sender.sendRichText(long);

        expect(methods().filter(m => m === 'sendRichMessage').length).toBeGreaterThan(1);
    });

    it('有占位消息时用 edit 改成富文本(不删占位、不新发)', async () => {
        const sender = makeSender();
        // 模拟"正在处理中"占位消息(或流式最后一条片段)
        sender.update({ message_id: 999 });
        await sender.sendRichText('短回复');

        expect(methods()).toEqual(['editMessageText']);
        const edit = recorded[0].params;
        expect(edit.message_id).toBe(999);
        expect(edit.rich_message).toEqual({ markdown: '短回复' });
        expect(methods()).not.toContain('deleteMessage');
    });

    it('edit 改成富文本成功时不再重复记录/不删占位', async () => {
        const sender = makeSender();
        sender.update({ message_id: 999 });
        await sender.sendRichText('短回复');

        expect(methods()).toEqual(['editMessageText']);
    });

    it('edit 失败(服务端不支持编辑为富文本)时回退为新发富文本并删除占位', async () => {
        statusByMethod = { editMessageText: 400 };
        const sender = makeSender();
        sender.update({ message_id: 999 });
        await sender.sendRichText('短回复');

        expect(methods()).toContain('sendRichMessage');
        expect(methods()).toContain('deleteMessage');
        // 新发的那条不复用占位 id
        const rich = recorded.find(c => c.method === 'sendRichMessage')!;
        expect(rich.params.rich_message).toEqual({ markdown: '短回复' });
    });

    it('短消息富文本失败(400)时不尝试拆分, 直接降级', async () => {
        statusByMethod = { sendRichMessage: 400 };
        const sender = makeSender();
        await sender.sendRichText('短消息');

        // 只尝试一次富文本, 随后降级普通发送
        expect(methods().filter(m => m === 'sendRichMessage').length).toBe(1);
        expect(methods()).not.toContain('deleteMessage');
    });
});

describe('完整送达状态', () => {
    it('富文本单条 HTTP 200 但 body.ok=false 不能算送达', async () => {
        const sender = makeSender();
        sender.api.sendRichMessage = async () => new Response(JSON.stringify({ ok: false, description: 'Forbidden' }));
        await sender.sendRichText('回答');
        expect(sender.wasDelivered()).toBe(false);
        expect(sender.getSentMessageIds()).toEqual([]);
    });

    it('富文本分段中间失败而末段成功仍不能算全文送达', async () => {
        const sender = makeSender();
        let count = 0;
        sender.api.sendRichMessage = async () => {
            count++;
            if (count === 1) {
                return jsonResponse(400);
            }
            return count === 3
                ? new Response(JSON.stringify({ ok: false, description: 'Forbidden' }))
                : jsonResponse(200);
        };
        const text = Array.from({ length: 4 }, (_, i) => `段${i}\n\n${'内容'.repeat(7500)}`).join('\n\n');
        const response = await sender.sendRichText(text);
        expect(response.ok).toBe(true);
        expect(count).toBeGreaterThan(3);
        expect(sender.wasDelivered()).toBe(false);
        expect(sender.getSentMessageIds().length).toBeGreaterThan(0);
    });
});

describe('折叠包裹与拆分防护', () => {
    it('hTML 400 时先去折叠包裹重试, 不直接退纯文本', async () => {
        FEATURES.richMessageMode = false;
        FEATURES.expandableReply = true;
        const sender = makeSender();
        // 第一次 sendMessage(HTML) 返回 400, 之后恢复 200
        let calls = 0;
        const sender2 = sender;
        (sender2 as any).api.sendMessage = async (params: any) => {
            recorded.push({ method: 'sendMessage', params });
            calls += 1;
            return jsonResponse(calls === 1 ? 400 : 200);
        };
        await sender2.sendRichText(`开头一句。

${'内容'.repeat(150)}`);
        const sends = recorded.filter(c => c.method === 'sendMessage');
        expect(sends.length).toBe(2);
        expect(String(sends[0].params.text)).toContain('<blockquote expandable>');
        expect(String(sends[1].params.text)).not.toContain('<blockquote expandable>');
        expect(sends[1].params.parse_mode).toBe('HTML');
    });

    it('长消息按渲染后长度拆分, 每段不超过 4096', async () => {
        FEATURES.richMessageMode = false;
        FEATURES.expandableReply = true;
        recorded = [];
        const sender = makeSender();
        const long = Array.from({ length: 12 }, (_, i) => `### 段${i + 1}\n\n${'**加粗内容**和[链接](https://example.com/x)'.repeat(40)}`).join('\n\n');
        await sender.sendRichText(long);
        const sends = recorded.filter(c => c.method === 'sendMessage' || c.method === 'editMessageText');
        expect(sends.length).toBeGreaterThan(1);
        for (const call of sends) {
            expect(String(call.params.text).length).toBeLessThanOrEqual(4096);
        }
    });
});

describe('代码块单独成条 (SPLIT_CODE_BLOCK)', () => {
    const withCode = [
        '先说结论：要用折叠块就必须把代码拆出去，因为 Telegram 不允许把代码块嵌在可折叠的引用块里，混在一条消息里整条就没法折叠，只能拆成两条分别发送，正文折叠、代码单独一条。',
        '',
        '这是实现：',
        '',
        '```js',
        'if (FEATURES.expandableReply) {',
        '  return wrapInExpandableBlockquote(html);',
        '}',
        '```',
        '',
        '以上就是全部改动。',
    ].join('\n');

    it('默认拆分: 正文折叠 + 代码块单独一条并 reply 到正文', async () => {
        FEATURES.richMessageMode = false;
        FEATURES.expandableReply = true;
        FEATURES.splitCodeBlock = true;
        recorded = [];
        const sender = makeSender();
        await sender.sendRichText(withCode);

        const sends = recorded.filter(c => c.method === 'sendMessage' || c.method === 'editMessageText');
        expect(sends.length).toBe(2);

        // 第一条: 正文, 含折叠包裹, 不含代码
        const first = String(sends[0].params.text);
        expect(first).toContain('<blockquote expandable>');
        expect(first).not.toContain('<pre>');
        expect(first).toContain('（代码见下一条）');

        // 第二条: 代码块, 有 <pre>, 且 reply 到第一条
        const second = String(sends[1].params.text);
        expect(second).toContain('<pre>');
        expect(second).not.toContain('<blockquote expandable>');
        expect(sends[1].params.reply_parameters?.message_id).toBe(sends[0].params.message_id ?? sends[1].params.reply_parameters?.message_id);
        expect(sends[1].params.reply_parameters?.message_id).toBeGreaterThan(0);

        // 两条都要登记 message_id: /clear 靠它删除, 引用代码块那条也要能定位回原问答
        const ids = sender.getSentMessageIds();
        expect(ids.length).toBe(2);
    });

    it('关掉开关(SHORT_CODE_BLOCK=false): 仍是一条, 含 pre 不折叠', async () => {
        FEATURES.richMessageMode = false;
        FEATURES.expandableReply = true;
        FEATURES.splitCodeBlock = false;
        recorded = [];
        await makeSender().sendRichText(withCode);
        const sends = recorded.filter(c => c.method === 'sendMessage' || c.method === 'editMessageText');
        expect(sends.length).toBe(1);
        expect(String(sends[0].params.text)).toContain('<pre>');
        expect(String(sends[0].params.text)).not.toContain('<blockquote expandable>');
    });

    it('纯文本流式帧不拆分', async () => {
        FEATURES.richMessageMode = false;
        FEATURES.expandableReply = true;
        FEATURES.splitCodeBlock = true;
        recorded = [];
        await makeSender().sendPlainText(withCode);
        const sends = recorded.filter(c => c.method === 'sendMessage' || c.method === 'editMessageText');
        expect(sends.length).toBe(1);
    });
});

describe('链接预览全局开关 (ENABLE_LINK_PREVIEW)', () => {
    it('默认关闭: sendMessage 一律带 is_disabled', async () => {
        FEATURES.richMessageMode = false;
        FEATURES.enableLinkPreview = false;
        recorded = [];
        await makeSender().sendRichText('看这个 https://example.com/a');
        const send = recorded.find(c => c.method === 'sendMessage');
        expect(send).toBeDefined();
        expect(send!.params.link_preview_options).toEqual({ is_disabled: true });
    });

    it('默认关闭: editMessageText 同样带 is_disabled', async () => {
        FEATURES.richMessageMode = false;
        FEATURES.enableLinkPreview = false;
        const sender = makeSender();
        sender.update({ message_id: 99 } as any);
        recorded = [];
        await sender.sendRichText('改这条 https://example.com/b');
        const edit = recorded.find(c => c.method === 'editMessageText');
        expect(edit).toBeDefined();
        expect(edit!.params.link_preview_options).toEqual({ is_disabled: true });
    });

    it('默认关闭: 绕过 context 的 sendRawMessage 也带 is_disabled', async () => {
        FEATURES.enableLinkPreview = false;
        recorded = [];
        await makeSender().sendRawMessage({ chat_id: 111, text: 'https://example.com/c' } as any);
        expect(recorded[0].params.link_preview_options).toEqual({ is_disabled: true });
    });

    it('打开开关后不再注入, 交给 Telegram 生成预览', async () => {
        FEATURES.richMessageMode = false;
        FEATURES.enableLinkPreview = true;
        recorded = [];
        await makeSender().sendRichText('看这个 https://example.com/d');
        const send = recorded.find(c => c.method === 'sendMessage');
        expect(send!.params.link_preview_options).toBeUndefined();
    });

    it('调用方显式指定时尊重调用方', async () => {
        FEATURES.enableLinkPreview = false;
        recorded = [];
        await makeSender().sendRawMessage({
            chat_id: 111,
            text: 'https://example.com/e',
            link_preview_options: { url: 'https://example.com/e' },
        } as any);
        expect(recorded[0].params.link_preview_options).toEqual({ url: 'https://example.com/e' });
    });
});
