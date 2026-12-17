import type { WorkerContext } from '#/config';
import type { Message } from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { imageBudgetSnapshot, reserveImage, withImageBudget } from './budget';
import { resolveFiles, sourceAllowed } from './draw-executor';
import { parseCompanionOutput as parse } from './draw-parser';
import { classifyEditIntent, wantsDrawing } from './edit-intent';
import { feedKey, projectMessage, recentFeed, recordEntry } from './feed';
import { gateEvaluate } from './gate';
import { CompanionRouter } from './index';
import { generateReply } from './reply';
import { cancelProactive, setMuted } from './scheduler';

jest.mock('./gate', () => ({ gateEvaluate: jest.fn() }));
jest.mock('./reply', () => ({ generateReply: jest.fn() }));
const gate = jest.mocked(gateEvaluate);
const reply = jest.mocked(generateReply);
const router = new CompanionRouter();
const context = { SHARE_CONTEXT: { botId: 42 }, companionTrigger: 'proactive_candidate' } as WorkerContext;
function msg(id: number, thread = 7): Message {
    return { chat: { id: -77, type: 'supergroup', title: 'group' }, message_thread_id: thread,
        date: Date.now() / 1000, message_id: id, text: '有个问题？' };
}
const candidate = (id: number) => expect(router.handle(msg(id), context)).rejects.toThrow('Handled as companion candidate');

beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    const data = new Map<string, string>();
    ENV.DATABASE = { get: async k => data.get(k) ?? null, put: async (k, v) => { data.set(k, v); }, delete: async k => { data.delete(k); } };
    Object.assign(ENV, { GROUP_COMPANION_ENABLE: true, GROUP_COMPANION_CHATS: ['-77'], SAFE_MODE: false,
        IS_POLLING_MODE: true, GROUP_PROACTIVE_ENABLE: true, GROUP_PROACTIVE_DRY_RUN: false,
        GROUP_AUTO_IMAGE_MAX_PER_HOUR: 1, GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE: true, GROUP_AUTO_IMAGE_PROACTIVE_ENABLE: false });
    gate.mockResolvedValue({ scene: 'question_unanswered', score: 90, reply_to_msg_id: 1, wait_for_human: true, need_image: false, reason: '' });
    reply.mockResolvedValue(null);
});
afterEach(() => {
    cancelProactive('42:-77:7');
    jest.useRealTimers();
});

it('only executes one trailing, standalone, non-code action', () => {
    expect(parse('[SKIP]')).toEqual({ kind: 'skip' });
    expect(parse('正文')).toEqual({ kind: 'text', text: '正文' });
    expect(parse('正文\n<draw>猫咪</draw>')).toEqual({ kind: 'draw', text: '正文', prompt: '猫咪', refs: [] });
    expect(parse('<draw refs="1,2">猫咪</draw>')).toMatchObject({ kind: 'draw', refs: [1, 2] });
    for (const code of ['`<draw>猫咪</draw>`', '```xml\n<draw>猫咪</draw>\n```']) expect(parse(code)).toEqual({ kind: 'text', text: code });
});
it.each(['[SKIP]\n<draw>猫咪</draw>', '<draw>猫咪', '</draw>', '<draw>猫咪</draw>\n<draw>猫咪</draw>',
    '前缀<draw>猫咪</draw>', '<draw>猫咪</draw>后缀', '<draw><draw>内容</draw></draw>', '<draw>猫</draw>',
    `<draw>${'a'.repeat(1501)}</draw>`, '<draw extra="1">猫咪</draw>', ...['', ', ,', '0', '1,1', 'a', '-1', '1,2,3,4,5'].map(ids => `<draw refs="${ids}">猫咪</draw>`)])('rejects malformed action %#', raw => {
    expect(parse(raw)).toMatchObject({ kind: 'text', invalid: true });
});
it('distinguishes edits, questions, reactions, ambiguity and protocol discussion', () => {
    expect(['再加副墨镜', '这张用的什么模型？', '哈哈哈', '改一下'].map(classifyEditIntent)).toEqual(['edit', 'chat', 'skip', 'clarify']);
    expect(wantsDrawing('画一个 <draw> 标签的代码示例')).toBe(false);
    expect(sourceAllowed('unmentioned_request')).toBe(true);
    expect(sourceAllowed('proactive_meme')).toBe(false);
});
it('does not mix topics or duplicate the same entry', () => {
    const key = feedKey(42, msg(31, 9));
    const entry = projectMessage(42, msg(31, 9));
    recordEntry(key, entry);
    recordEntry(key, entry);
    recordEntry(key, projectMessage(43, msg(31, 9)));
    recordEntry(key, projectMessage(42, msg(32)));
    expect(recentFeed(key)).toEqual([entry]);
    expect(() => resolveFiles([33], [entry])).toThrow();
    expect(() => resolveFiles([31], [entry])).toThrow();
});
it('shares the last slot and preserves completed or uncertain charges', async () => {
    const chat = '42:-77';
    await expect(withImageBudget(msg(1), context, false, async () => { throw new Error('download'); })).rejects.toThrow('download');
    expect((await imageBudgetSnapshot(chat)).day).toBe(0);
    await expect(withImageBudget(msg(1), context, false, async submit => { submit(); throw new Error('timeout'); })).rejects.toThrow('timeout');
    expect((await imageBudgetSnapshot(chat)).reservations[0].status).toBe('uncertain');
    expect(await reserveImage(chat, '1', 'msg:1')).toBe(false);
    await jest.advanceTimersByTimeAsync(3600_001);
    expect(await Promise.all([reserveImage(chat, 'a', 'album:x'), reserveImage(chat, 'b', 'album:y')])).toEqual([true, false]);
});
it('debounces fragments and counts Gate only in shadow mode', async () => {
    ENV.GROUP_PROACTIVE_DRY_RUN = true;
    for (const id of [1, 2, 3, 4]) await candidate(id);
    await expect(router.handle(msg(1), context)).rejects.toThrow('Duplicate companion candidate');
    await jest.advanceTimersByTimeAsync(16000);
    expect(gate).toHaveBeenCalledTimes(1);
    expect(reply).not.toHaveBeenCalled();
});
it('stops on a failed claim', async () => {
    ENV.DATABASE.put = async () => { throw new Error('KV unavailable'); };
    await expect(router.handle(msg(1), context)).rejects.toThrow('Companion claim failed');
    await jest.advanceTimersByTimeAsync(16000);
    expect(gate).not.toHaveBeenCalled();
});
it('waits from the first fragment and cancels on a human answer', async () => {
    await candidate(1);
    await jest.advanceTimersByTimeAsync(14999);
    expect(reply).not.toHaveBeenCalled();
    await candidate(2);
    await jest.advanceTimersByTimeAsync(20000);
    expect(reply).not.toHaveBeenCalled();
});
it.each(['mute', 'mention'])('invalidates generation on %s', async reason => {
    let finish!: () => void;
    reply.mockImplementationOnce(() => new Promise(resolve => { finish = () => resolve(null); }));
    await candidate(1);
    await jest.advanceTimersByTimeAsync(15000);
    const turn = reply.mock.calls[0][2]!;
    expect(turn.isCurrent()).toBe(true);
    if (reason === 'mute') await setMuted('42:-77', 1);
    else await expect(router.handle(msg(3), { ...context, companionTrigger: 'alias' } as WorkerContext)).rejects.toThrow('Companion skipped');
    expect(turn.isCurrent()).toBe(false);
    finish();
});
