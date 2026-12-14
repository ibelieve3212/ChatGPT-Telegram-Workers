import type { HistoryItem } from './types';
import { ENV } from '#/config';
import { renderOpenAIMessages } from './openai_compatibility';

// renderOpenAIMessages 决定最终发给模型的 messages 结构,
// system 提示词的位置与去重直接影响模型是否收到重复指令。

beforeEach(() => {
    ENV.SYSTEM_PROMPT_MODE = 'system';
    ENV.TELEGRAM_IMAGE_TRANSFER_MODE = 'url';
});

describe('system 提示词', () => {
    it('默认模式下插入一条 system 在最前', async () => {
        const items: HistoryItem[] = [{ role: 'user', content: '问' }];
        const msgs = await renderOpenAIMessages('系统提示', items, null, null, 1);
        expect(msgs[0]).toEqual({ role: 'system', content: '系统提示' });
        expect(msgs.filter((m: any) => m.role === 'system')).toHaveLength(1);
    });

    it('历史中间夹带 system 消息时也要清掉, 不能变成两条', async () => {
        const items: HistoryItem[] = [
            { role: 'user', content: '第一问' },
            { role: 'system', content: '历史里混进来的' },
            { role: 'assistant', content: '回答' },
        ];
        const msgs = await renderOpenAIMessages('新提示', items, null, null, 1);
        const systems = msgs.filter((m: any) => m.role === 'system');
        expect(systems).toHaveLength(1);
        expect(systems[0].content).toBe('新提示');
    });

    it('prepend 模式并入最后一条用户消息, 不产生 system 消息', async () => {
        ENV.SYSTEM_PROMPT_MODE = 'prepend';
        const items: HistoryItem[] = [
            { role: 'user', content: '第一问' },
            { role: 'assistant', content: '回答' },
            { role: 'user', content: '第二问' },
        ];
        const msgs = await renderOpenAIMessages('系统提示', items, null, null, 1);
        expect(msgs.some((m: any) => m.role === 'system')).toBe(false);
        // 并入的是最后一条 user
        expect(msgs[msgs.length - 1].content).toBe('系统提示\n\n第二问');
    });

    it('prepend 模式对多段内容只改 text 段', async () => {
        ENV.SYSTEM_PROMPT_MODE = 'prepend';
        const items: HistoryItem[] = [{
            role: 'user',
            content: [
                { type: 'text', text: '看图' },
                { type: 'image', image: 'https://api.telegram.org/file/bot42:tok/x.jpg' },
            ],
        } as any];
        const msgs = await renderOpenAIMessages('系统提示', items, null, null, 1);
        const last = msgs[msgs.length - 1];
        expect(Array.isArray(last.content)).toBe(true);
        expect(last.content[0].text).toBe('系统提示\n\n看图');
    });

    it('prepend 模式没有 user 消息时不抛错', async () => {
        ENV.SYSTEM_PROMPT_MODE = 'prepend';
        const items: HistoryItem[] = [{ role: 'assistant', content: '只有回答' }];
        const msgs = await renderOpenAIMessages('系统提示', items, null, null, 1);
        expect(msgs).toHaveLength(1);
        expect(msgs[0].role).toBe('assistant');
    });
});

describe('当前消息与历史的区分', () => {
    it('currentMessageCount=1 时最后一条算当前消息', async () => {
        const items: HistoryItem[] = [
            { role: 'user', content: '历史' },
            { role: 'user', content: '当前' },
        ];
        const reports: any[] = [];
        // 用一张会走 URL 分支的图触发 onImageRender
        (items[1] as any).content = [
            { type: 'text', text: '当前' },
            { type: 'image', image: 'https://api.telegram.org/file/bot42:tok/cur.jpg' },
        ];
        await renderOpenAIMessages(undefined, items, ['url' as any], r => reports.push(r), 1);
        expect(reports).toHaveLength(1);
        expect(reports[0].source).toBe('current');
    });

    it('历史里的图片上报为 history', async () => {
        const items: HistoryItem[] = [
            {
                role: 'user',
                content: [
                    { type: 'text', text: '历史图' },
                    { type: 'image', image: 'https://api.telegram.org/file/bot42:tok/old.jpg' },
                ],
            } as any,
            { role: 'user', content: '当前' },
        ];
        const reports: any[] = [];
        await renderOpenAIMessages(undefined, items, ['url' as any], r => reports.push(r), 1);
        expect(reports).toHaveLength(1);
        expect(reports[0].source).toBe('history');
    });
});

describe('图片地址脱敏', () => {
    it('上报的 url 里 bot token 被打码', async () => {
        const items: HistoryItem[] = [{
            role: 'user',
            content: [
                { type: 'text', text: 'x' },
                { type: 'image', image: 'https://api.telegram.org/file/bot123456:AAAsecret/photos/a.jpg' },
            ],
        } as any];
        const reports: any[] = [];
        await renderOpenAIMessages(undefined, items, ['url' as any], r => reports.push(r), 1);
        expect(reports[0].url).not.toContain('AAAsecret');
        expect(reports[0].url).toContain('bot***');
    });
});
