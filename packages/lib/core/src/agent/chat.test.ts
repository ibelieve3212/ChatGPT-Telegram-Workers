import { ENV } from '#/config';
import { loadHistory, requestChatTurn } from './chat';

// 会话闲时重置逻辑测试:
// 群聊闲置超过 SESSION_IDLE_TIMEOUT(默认1800s)自动开新会话。
// 关键回归点: 哨兵 key 带 TTL(2×超时), 闲置超过 1 小时后哨兵被 KV 删除,
// 此时也必须重置会话 —— 否则隔天回来时旧历史复活(用户实测踩过的坑)。
// 私聊默认不重置, 可通过 SESSION_IDLE_TIMEOUT_PRIVATE 开启。

const GROUP_KEY = 'history:-100123:42:10001';
const SENTINEL_KEY = `last_active:${GROUP_KEY}`;

function createMockDatabase() {
    const store = new Map<string, string>();
    return {
        get: async (k: string): Promise<string | null> => store.get(k) ?? null,
        put: async (k: string, v: string): Promise<void> => {
            store.set(k, v);
        },
        delete: async (k: string): Promise<void> => {
            store.delete(k);
        },
        listKeys: async (prefix: string): Promise<string[]> => [...store.keys()].filter(key => key.startsWith(prefix)),
        _store: store,
    };
}

const OLD_HISTORY = [
    { role: 'user', content: '懂车帝测试尊界汽车刹车踏板支架断裂怎么看' },
    { role: 'assistant', content: '这是昨天的回答' },
];

describe('loadHistory 会话闲时重置', () => {
    beforeEach(() => {
        (ENV as any).DATABASE = createMockDatabase();
        ENV.SESSION_IDLE_TIMEOUT = 1800;
        ENV.SESSION_IDLE_TIMEOUT_PRIVATE = 0;
        ENV.AUTO_TRIM_HISTORY = true;
        ENV.MAX_HISTORY_LENGTH = 20;
        ENV.MAX_TOKEN_LENGTH = -1;
    });

    const seedHistory = async (): Promise<void> => {
        await ENV.DATABASE.put(GROUP_KEY, JSON.stringify(OLD_HISTORY));
    };

    it('群聊: 闲置超过30分钟 → 自动重置会话', async () => {
        await seedHistory();
        const now = Math.floor(Date.now() / 1000);
        await ENV.DATABASE.put(SENTINEL_KEY, String(now - 1900)); // 闲置约31.7分钟
        const history = await loadHistory(GROUP_KEY, 'supergroup');
        expect(history).toEqual([]);
    });

    it('群聊: 闲置未超过30分钟 → 保留历史', async () => {
        await seedHistory();
        const now = Math.floor(Date.now() / 1000);
        await ENV.DATABASE.put(SENTINEL_KEY, String(now - 100)); // 闲置100秒
        const history = await loadHistory(GROUP_KEY, 'supergroup');
        expect(history).toEqual(OLD_HISTORY);
    });

    it('群聊: 哨兵key已过期(隔天回来) → 同样重置 (TTL漏洞修复回归)', async () => {
        // 模拟: 前一天活跃后闲置超过哨兵TTL(1小时), KV已自动删除哨兵, 但历史key仍在
        await seedHistory();
        const history = await loadHistory(GROUP_KEY, 'supergroup');
        expect(history).toEqual([]);
        // 新存储用独立的活动记录，不再争写旧版哨兵。
        const activity = await ENV.DATABASE.listKeys!(`chat-turns:${GROUP_KEY}/active/`);
        expect(activity).toHaveLength(1);
        expect(await loadHistory(GROUP_KEY, 'supergroup')).toEqual([]);
    });

    it('私聊: 默认不做闲时重置, 隔天历史保留 (设计行为)', async () => {
        await seedHistory();
        // 不写哨兵, 也不写活跃时间 → 即使闲置任意久
        const history = await loadHistory(GROUP_KEY, 'private');
        expect(history).toEqual(OLD_HISTORY);
        // 私聊不应写哨兵 key
        expect(await (ENV.DATABASE as any)._store.get(SENTINEL_KEY)).toBeUndefined();
    });

    it('私聊: SESSION_IDLE_TIMEOUT_PRIVATE 开启后闲置超时 → 重置', async () => {
        ENV.SESSION_IDLE_TIMEOUT_PRIVATE = 1800;
        await seedHistory();
        const now = Math.floor(Date.now() / 1000);
        await ENV.DATABASE.put(SENTINEL_KEY, String(now - 1900)); // 闲置约31.7分钟
        const history = await loadHistory(GROUP_KEY, 'private');
        expect(history).toEqual([]);
        const activity = await ENV.DATABASE.listKeys!(`chat-turns:${GROUP_KEY}/active/`);
        expect(activity).toHaveLength(1);
        expect(await loadHistory(GROUP_KEY, 'private')).toEqual([]);
    });

    it('私聊: SESSION_IDLE_TIMEOUT_PRIVATE 开启但闲置未超时 → 保留历史', async () => {
        ENV.SESSION_IDLE_TIMEOUT_PRIVATE = 1800;
        await seedHistory();
        const now = Math.floor(Date.now() / 1000);
        await ENV.DATABASE.put(SENTINEL_KEY, String(now - 100));
        const history = await loadHistory(GROUP_KEY, 'private');
        expect(history).toEqual(OLD_HISTORY);
    });

    it('私聊: 开启后哨兵过期(隔天回来) → 同样重置', async () => {
        ENV.SESSION_IDLE_TIMEOUT_PRIVATE = 1800;
        await seedHistory();
        // 无哨兵(已过期), 但开关开启 → 必须重置, 不能复活旧历史
        const history = await loadHistory(GROUP_KEY, 'private');
        expect(history).toEqual([]);
    });

    it('全新群聊: 无历史无哨兵 → 空历史不报错', async () => {
        const history = await loadHistory(GROUP_KEY, 'group');
        expect(history).toEqual([]);
    });

    it('sESSION_IDLE_TIMEOUT=0 时禁用重置', async () => {
        ENV.SESSION_IDLE_TIMEOUT = 0;
        await seedHistory();
        const now = Math.floor(Date.now() / 1000);
        await ENV.DATABASE.put(SENTINEL_KEY, String(now - 99999));
        const history = await loadHistory(GROUP_KEY, 'supergroup');
        expect(history).toEqual(OLD_HISTORY);
    });
});

describe('[diag] 聊天上下文日志', () => {
    const KEY = 'history:-100999:42';
    const contextStub = () => ({
        SHARE_CONTEXT: { chatHistoryKey: KEY, chatType: 'supergroup', botId: 42 },
        USER_CONFIG: {},
        requestStartedAt: Date.now(),
    }) as any;

    beforeEach(() => {
        (ENV as any).DATABASE = createMockDatabase();
        ENV.AUTO_TRIM_HISTORY = true;
        ENV.MAX_HISTORY_LENGTH = 20;
        ENV.SESSION_IDLE_TIMEOUT = 1800;
        ENV.SESSION_IDLE_TIMEOUT_PRIVATE = 0;
        ENV.DEBUG_MODE = true;
    });

    afterEach(() => {
        ENV.DEBUG_MODE = false;
        jest.restoreAllMocks();
    });

    it('打印历史条数, 也打印每条的角色与正文摘要', async () => {
        const order = `${String(Date.now()).padStart(13, '0')}-${String(1).padStart(16, '0')}`;
        await ENV.DATABASE.put(`chat-turns:${KEY}/turn/${order}`, JSON.stringify([
            { role: 'user', content: '67 meta内核' },
            { role: 'assistant', content: '既然你用的是 Meta 内核（Mihomo），那自动换节点大概率是代理组策略导致的' },
        ]));
        const lines: string[] = [];
        jest.spyOn(console, 'log').mockImplementation((...args: any[]) => {
            lines.push(args.map(a => typeof a === 'string' ? a : JSON.stringify(a)).join(' '));
        });
        const agent = {
            request: async () => ({ text: 'ok', responses: [] }),
        } as any;
        await requestChatTurn(
            { role: 'user', content: '2' },
            contextStub(),
            agent,
            null,
            null,
            'none',
            undefined,
            { includeSessionHistory: true, inputMessageId: 2 },
        );
        const context = lines.find(line => line.includes('聊天上下文'));
        expect(context).toBeDefined();
        expect(context).toContain('"historyMessages":2');
        expect(context).toContain('user:67 meta内核');
        expect(context).toContain('assistant:既然你用的是 Meta 内核');
    });
});

// 截图里的问题: 引用上一条回复只回「2」, 模型把祖先轮当成格式要求。
// 期望: 短输入只带被引用的那一轮(3 条), 祖先轮不该进来。
describe('短输入不回溯祖先轮', () => {
    const KEY = 'history:-1001488636704:42';
    const turnKey = (n: number) => `chat-turns:${KEY}/turn/${String(Date.now() + n).padStart(13, '0')}-${String(n).padStart(16, '0')}`;
    const ctx = () => ({ SHARE_CONTEXT: { chatHistoryKey: KEY, chatType: 'supergroup', botId: 42 }, USER_CONFIG: {}, requestStartedAt: Date.now() }) as any;

    beforeEach(() => {
        (ENV as any).DATABASE = createMockDatabase();
        ENV.AUTO_TRIM_HISTORY = true;
        ENV.MAX_HISTORY_LENGTH = 20;
        ENV.SESSION_IDLE_TIMEOUT = 0;
        ENV.SESSION_IDLE_TIMEOUT_PRIVATE = 0;
    });

    it('「2」只带 meta内核 那一轮, 祖先那轮(含 1.2.3.4)不进来', async () => {
        await ENV.DATABASE.put(turnKey(0), JSON.stringify([
            { role: 'user', content: '更早的一轮: 我想确认一个关键问题 1.手动 2.一直在跳 3.过几分钟 4.IP 变了', replyLink: { messageIds: [90] } },
            { role: 'assistant', content: '更早的回答: 先看 proxy-groups' },
        ]));
        await ENV.DATABASE.put(turnKey(1), JSON.stringify([
            { role: 'user', content: 'meta内核', replyLink: { messageIds: [100], parentId: 90 } },
            { role: 'assistant', content: '既然你用的是 Meta 内核（Mihomo）' },
        ]));
        const captured: any[] = [];
        const agent = {
            request: async (p: any) => {
                captured.push(p);
                return { text: 'ok', responses: [] };
            },
        } as any;
        // 长输入仍按引用链多层续聊
        await requestChatTurn({ role: 'user', content: '2' }, ctx(), agent, null, null, 'none', undefined, {
            includeSessionHistory: true,
            inputMessageId: 3,
            reply: { messageId: 100 },
        });
        const messages = captured[0].messages;
        expect(messages.map((m: any) => m.role)).toEqual(['user', 'assistant', 'user']);
        expect(String(messages[0].content)).toContain('meta内核');
    });
});
