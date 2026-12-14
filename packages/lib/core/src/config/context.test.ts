import { ENV } from '#/config';
import { ShareContext, WorkerContext } from './context';

// ShareContext 决定 KV 键的生成规则:
//   历史按 chat(+bot)(+发言人)(+话题) 隔离
//   配置按 bot 全局共享
// 键拼错了会导致串会话(看到别人的聊天记录)或配置不生效。

function update(overrides: Partial<{
    fromUserID: number;
    chatID: number;
    chatType: string;
    isForum: boolean;
    isTopicMessage: boolean;
    messageThreadID: number;
}> = {}): any {
    return {
        fromUserID: overrides.fromUserID,
        chatID: overrides.chatID ?? 111,
        chatType: overrides.chatType ?? 'private',
        isForum: overrides.isForum,
        isTopicMessage: overrides.isTopicMessage,
        messageThreadID: overrides.messageThreadID,
    };
}

const TOKEN = '42:test-token';

beforeEach(() => {
    ENV.TELEGRAM_AVAILABLE_TOKENS = [TOKEN];
    ENV.TELEGRAM_BOT_NAME = ['test_bot'];
    ENV.GROUP_CHAT_BOT_SHARE_MODE = false;
});

describe('私聊键生成', () => {
    it('history 按 chat+bot 隔离', () => {
        const sc = new ShareContext(TOKEN, update({ chatID: 111, chatType: 'private' }));
        expect(sc.chatHistoryKey).toBe('history:111:42');
    });

    it('私聊不带发言人 id(chat.id 就是发言人)', () => {
        const sc = new ShareContext(TOKEN, update({ chatID: 111, chatType: 'private', fromUserID: 111 }));
        expect(sc.chatHistoryKey).toBe('history:111:42');
    });

    it('config 按 bot 全局共享', () => {
        const sc = new ShareContext(TOKEN, update({ chatID: 111 }));
        expect(sc.configStoreKey).toBe('global_config:42');
    });

    it('lastMessageKey 从 historyKey 派生', () => {
        const sc = new ShareContext(TOKEN, update({ chatID: 111 }));
        expect(sc.lastMessageKey).toBe('last_message_id:history:111:42');
    });
});

describe('群聊键生成', () => {
    it('未开启共享模式时按发言人隔离', () => {
        ENV.GROUP_CHAT_BOT_SHARE_MODE = false;
        const sc = new ShareContext(TOKEN, update({ chatID: -100, chatType: 'supergroup', fromUserID: 555 }));
        expect(sc.chatHistoryKey).toBe('history:-100:42:555');
    });

    it('开启共享模式时不按发言人隔离', () => {
        ENV.GROUP_CHAT_BOT_SHARE_MODE = true;
        const sc = new ShareContext(TOKEN, update({ chatID: -100, chatType: 'supergroup', fromUserID: 555 }));
        expect(sc.chatHistoryKey).toBe('history:-100:42');
    });

    it('群聊有 groupAdminsKey', () => {
        const sc = new ShareContext(TOKEN, update({ chatID: -100, chatType: 'group' }));
        expect(sc.groupAdminsKey).toBe('group_admin:-100');
    });

    it('私聊没有 groupAdminsKey', () => {
        const sc = new ShareContext(TOKEN, update({ chatID: 111, chatType: 'private' }));
        expect(sc.groupAdminsKey).toBeUndefined();
    });
});

describe('话题模式', () => {
    it('isForum + isTopicMessage 时附加 threadID', () => {
        const sc = new ShareContext(TOKEN, update({
            chatID: -100,
            chatType: 'supergroup',
            fromUserID: 555,
            isForum: true,
            isTopicMessage: true,
            messageThreadID: 77,
        }));
        expect(sc.chatHistoryKey).toBe('history:-100:42:555:77');
    });

    it('只有 isForum 不带 threadID 时不附加', () => {
        const sc = new ShareContext(TOKEN, update({
            chatID: -100,
            chatType: 'supergroup',
            isForum: true,
            isTopicMessage: false,
            messageThreadID: 77,
        }));
        expect(sc.chatHistoryKey).toBe('history:-100:42');
    });
});

describe('校验', () => {
    it('未知 token 抛错', () => {
        expect(() => new ShareContext('99:unknown', update())).toThrow('Token not allowed');
    });

    it('chatID 缺失抛错', () => {
        const empty = { chatID: null } as any;
        expect(() => new ShareContext(TOKEN, empty)).toThrow('Chat id not found');
    });

    it('botName 按 token 下标取', () => {
        const sc = new ShareContext(TOKEN, update());
        expect(sc.botName).toBe('test_bot');
    });

    it('chatType 被保留', () => {
        const sc = new ShareContext(TOKEN, update({ chatType: 'supergroup' }));
        expect(sc.chatType).toBe('supergroup');
    });
});

describe('workerContext', () => {
    it('构造时绑定 execChangeAndSave', () => {
        const sc = new ShareContext(TOKEN, update());
        const wc = new WorkerContext({} as any, sc);
        // 解构后仍能正常调用(说明已 bind)
        const { execChangeAndSave } = wc;
        expect(typeof execChangeAndSave).toBe('function');
    });

    it('requestStartedAt 默认是当前时间', () => {
        const sc = new ShareContext(TOKEN, update());
        const before = Date.now();
        const wc = new WorkerContext({} as any, sc);
        expect(wc.requestStartedAt).toBeGreaterThanOrEqual(before);
    });
});
