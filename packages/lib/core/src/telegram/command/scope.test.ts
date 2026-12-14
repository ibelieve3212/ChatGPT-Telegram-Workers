import { ENV } from '#/config';
import { commandsBindScope, commandsDocument, commandsForChatMember, knownCommands } from './index';

// Telegram BotCommand 的硬约束(官方文档):
//   command: 1-32 字符, 只能包含小写英文字母、数字和下划线
// 不能带前导 '/', 不能有中文/点号。违反时 setMyCommands 整个请求被拒,
// 结果是"所有命令菜单都注册失败", 而不只是那一条。

const TELEGRAM_COMMAND_RE = /^[a-z0-9_]{1,32}$/;

function collectCommands(scopeMap: Record<string, any>): string[] {
    const out: string[] = [];
    for (const data of Object.values(scopeMap)) {
        for (const cmd of data.commands ?? []) {
            out.push(cmd.command);
        }
    }
    return out;
}

beforeEach(() => {
    (ENV as any).HIDE_COMMAND_BUTTONS = [];
    (ENV as any).CUSTOM_COMMAND = {};
    (ENV as any).PLUGINS_COMMAND = {};
    (ENV as any).I18N = {
        command: {
            help: {
                summary: '',
                start: '开始',
                new: '新对话',
                chat: '对话',
                img: '生图',
                version: '版本',
                system: '系统',
                models: '模型',
                imgmodels: '生图模型',
                av: '冲',
                help: '帮助',
                clear: '清理',
            },
        },
    } as any;
});

describe('commandsBindScope 产出的命令名必须符合 Telegram 约束', () => {
    it('系统命令不带前导斜杠', () => {
        const cmds = collectCommands(commandsBindScope());
        for (const cmd of cmds) {
            expect(cmd.startsWith('/')).toBe(false);
        }
    });

    it('系统命令符合 ^[a-z0-9_]{1,32}$', () => {
        const cmds = collectCommands(commandsBindScope());
        expect(cmds.length).toBeGreaterThan(0);
        for (const cmd of cmds) {
            expect(cmd).toMatch(TELEGRAM_COMMAND_RE);
        }
    });

    it('中文自定义命令不能进菜单(会被 Telegram 拒绝)', () => {
        (ENV as any).CUSTOM_COMMAND = {
            '/我的命令': { value: 'x', scope: ['all_private_chats'], description: '中文' },
        };
        const cmds = collectCommands(commandsBindScope());
        // 非法命令名不该出现在注册列表里
        expect(cmds).not.toContain('/我的命令');
        expect(cmds).not.toContain('我的命令');
    });

    it('合法自定义命令以不带斜杠的形式注册', () => {
        (ENV as any).CUSTOM_COMMAND = {
            '/mycmd': { value: 'x', scope: ['all_private_chats'], description: '我的命令' },
        };
        const cmds = collectCommands(commandsBindScope());
        expect(cmds).toContain('mycmd');
        expect(cmds).not.toContain('/mycmd');
    });

    it('点号别名命令不进菜单', () => {
        const cmds = collectCommands(commandsBindScope());
        expect(cmds.some(c => c.startsWith('.'))).toBe(false);
    });
});

describe('commandsForChatMember 同样受约束', () => {
    it('产出的命令名符合 ^[a-z0-9_]{1,32}$', () => {
        const list = commandsForChatMember();
        for (const cmd of list) {
            expect(cmd.command).toMatch(TELEGRAM_COMMAND_RE);
        }
    });
});

describe('commandsDocument', () => {
    it('文档里保留完整命令写法(带斜杠), 这是给人看的', () => {
        const docs = commandsDocument();
        expect(docs.length).toBeGreaterThan(0);
        // 文档用途不同, 允许带斜杠
        expect(docs.some(d => d.command.startsWith('/'))).toBe(true);
    });
});

describe('knownCommands', () => {
    it('包含系统命令的完整写法', () => {
        const set = knownCommands();
        expect(set.has('/clear')).toBe(true);
        expect(set.has('.生图')).toBe(true);
    });

    it('包含自定义与插件命令', () => {
        (ENV as any).CUSTOM_COMMAND = { '/custom': { value: 'x' } };
        (ENV as any).PLUGINS_COMMAND = { '/plug': { value: 'y' } };
        const set = knownCommands();
        expect(set.has('/custom')).toBe(true);
        expect(set.has('/plug')).toBe(true);
    });
});
