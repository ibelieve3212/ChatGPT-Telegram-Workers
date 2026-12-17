import type { WorkerContext } from '#/config';
import type { Message } from 'telegram-bot-api-types';
import { ENV, FEATURES } from '#/config';
import { StopMessageHandling } from '../handler/types';
import { classifyEditIntent } from './edit-intent';
import { recentFeed } from './feed';
import { gateEvaluate } from './gate';
import { CompanionRouter } from './index';
import { cancelProactive, companionStatus, setMuted } from './scheduler';

jest.mock('./gate', () => ({ gateEvaluate: jest.fn() }));
const mockChat = jest.fn(async () => ({ text: '主动回答', responses: [] }));
const mockSend = jest.fn(async () => Response.json({ ok: true, result: { message_id: 99, chat: { id: -321 }, text: '主动回答' } }));
jest.mock('#/agent', () => ({
    getChatCompletionDeadlineMs: () => Date.now() + 60000,
    loadChatLLM: () => ({ request: mockChat }),
}));
jest.mock('../api', () => ({ createTelegramBotAPI: () => ({ sendMessage: mockSend }) }));

const router = new CompanionRouter();
const chat = '42:-321';
const topic = `${chat}:7`;
const gate = jest.mocked(gateEvaluate);
function post(id: number, trigger: 'proactive_candidate' | 'alias' = 'proactive_candidate', thread = 7) {
    const message: Message = { message_id: id, date: Math.floor(Date.now() / 1000), message_thread_id: thread,
        chat: { id: -321, type: 'supergroup', title: 'test' }, text: '今天的天气真不错' };
    const context = { companionTrigger: trigger, SHARE_CONTEXT: { botId: 42, botToken: '42:offline' },
        USER_CONFIG: {}, requestStartedAt: Date.now() } as WorkerContext;
    return router.handle(message, context).catch(error => {
        if (!(error instanceof StopMessageHandling)) throw error;
        return null;
    });
}

beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    const data = new Map<string, string>();
    ENV.DATABASE = { get: async key => data.get(key) ?? null, put: async (key, value) => { data.set(key, value); },
        delete: async key => { data.delete(key); } };
    Object.assign(ENV, { GROUP_CHAT_BOT_ENABLE: true, GROUP_COMPANION_ENABLE: true, GROUP_COMPANION_CHATS: ['-321'],
        IS_POLLING_MODE: true, SAFE_MODE: false, GROUP_PROACTIVE_ENABLE: true, GROUP_PROACTIVE_DRY_RUN: false,
        GROUP_PROACTIVE_DEBOUNCE_MS: 10 });
    FEATURES.richMessageMode = false;
    gate.mockResolvedValue({ scene: 'chat', score: 99, reply_to_msg_id: 1, wait_for_human: false, need_image: false, reason: 'offline' });
});
afterEach(() => {
    cancelProactive(topic);
    cancelProactive(`${chat}:8`);
    jest.useRealTimers();
});

it.each(['加了什么滤镜？', '加了滤镜之后更有感觉了', '修改后的效果真棒！'])('提问和评价走聊天：%s', input => {
    expect(classifyEditIntent(input)).toBe('chat');
});
it('保留明确改图、模糊追问、纯表情静默', () => {
    expect(['再加副墨镜', '改一下', '😂'].map(classifyEditIntent)).toEqual(['edit', 'clarify', 'skip']);
});
it.each(['mention', 'mute'])('KV 认领期间发生 %s，旧候选不能重新入队', async reason => {
    const put = ENV.DATABASE.put;
    let release!: () => void;
    let started!: () => void;
    const waiting = new Promise<void>(resolve => { started = resolve; });
    const barrier = new Promise<void>(resolve => { release = resolve; });
    ENV.DATABASE.put = async (key, value, info) => {
        if (key === `companion-proactive:${chat}:msg:1`) {
            started();
            await barrier;
        }
        await put(key, value, info);
    };
    const earlier = post(1);
    await waiting;
    if (reason === 'mention') await post(2, 'alias');
    else {
        await setMuted(chat, 5);
        await setMuted(chat, 0);
    }
    release();
    await earlier;
    await jest.advanceTimersByTimeAsync(4000);
    expect(gate).not.toHaveBeenCalled();
    expect(mockSend).toHaveBeenCalledTimes(reason === 'mention' ? 1 : 0);
    await post(3);
    await jest.advanceTimersByTimeAsync(20);
    expect(gate).toHaveBeenCalledTimes(1);
});
it('429 等待期间静音，禁止重发、回写和扣发言额度', async () => {
    jest.spyOn(Math, 'random').mockReturnValue(0);
    try {
        mockSend.mockResolvedValueOnce(Response.json({ ok: false, parameters: { retry_after: 5 } }, { status: 429 }));
        await post(1);
        await jest.advanceTimersByTimeAsync(2500);
        expect(mockSend).toHaveBeenCalledTimes(1);
        await setMuted(chat, 5);
        await jest.advanceTimersByTimeAsync(6000);
        expect(mockSend).toHaveBeenCalledTimes(1);
        expect(recentFeed(topic).some(item => item.self)).toBe(false);
        expect((await companionStatus(chat)).sent_last_hour).toBe(0);
    } finally {
        jest.restoreAllMocks();
    }
});
