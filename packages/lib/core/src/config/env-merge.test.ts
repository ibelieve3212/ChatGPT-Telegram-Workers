import { Environment } from './env';

// ENV.merge 是配置解析的唯一入口: 旧变量迁移、命令注册、API base 规范化都在这里。
// 之前只有一个"能加载 wrangler-example.toml"的冒烟测试。

function freshEnv(): any {
    // 用新的 Environment 实例隔离, 避免污染全局 ENV
    const EnvClass = Environment as any;
    return new EnvClass();
}

beforeEach(() => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('旧版环境变量迁移', () => {
    it('tELEGRAM_TOKEN 并入 TELEGRAM_AVAILABLE_TOKENS', () => {
        const env = freshEnv();
        env.merge({ TELEGRAM_TOKEN: 'tok1', DATABASE: {} });
        expect(env.TELEGRAM_AVAILABLE_TOKENS).toContain('tok1');
    });

    it('重复的 TELEGRAM_TOKEN 不重复追加', () => {
        const env = freshEnv();
        env.merge({ TELEGRAM_TOKEN: 'tok1', DATABASE: {} });
        const before = env.TELEGRAM_AVAILABLE_TOKENS.length;
        env.merge({ TELEGRAM_TOKEN: 'tok1', DATABASE: {} });
        expect(env.TELEGRAM_AVAILABLE_TOKENS.length).toBe(before);
    });

    it('oPENAI_API_DOMAIN 转成带 /v1 的 base', () => {
        const env = freshEnv();
        env.merge({ OPENAI_API_DOMAIN: 'https://api.example.com', DATABASE: {} });
        expect(env.USER_CONFIG.OPENAI_API_BASE).toBe('https://api.example.com/v1');
    });

    it('已配置 OPENAI_API_BASE 时不被旧变量覆盖', () => {
        const env = freshEnv();
        env.merge({
            OPENAI_API_DOMAIN: 'https://old.example.com',
            OPENAI_API_BASE: 'https://new.example.com/v1',
            DATABASE: {},
        });
        expect(env.USER_CONFIG.OPENAI_API_BASE).toBe('https://new.example.com/v1');
    });

    it('旧版 API_KEY 逗号分隔拆成数组', () => {
        const env = freshEnv();
        env.merge({ API_KEY: 'k1,k2,k3', DATABASE: {} });
        expect(env.USER_CONFIG.OPENAI_API_KEY).toEqual(['k1', 'k2', 'k3']);
    });

    it('旧版 CHAT_MODEL 迁移', () => {
        const env = freshEnv();
        env.merge({ CHAT_MODEL: 'gpt-4o', DATABASE: {} });
        expect(env.USER_CONFIG.OPENAI_CHAT_MODEL).toBe('gpt-4o');
    });
});

describe('aPI base 尾部斜杠', () => {
    it('oPENAI_API_BASE 的尾部斜杠被去掉', () => {
        const env = freshEnv();
        env.merge({ OPENAI_API_BASE: 'https://api.example.com/v1///', DATABASE: {} });
        expect(env.USER_CONFIG.OPENAI_API_BASE).toBe('https://api.example.com/v1');
    });

    it('tELEGRAM_API_DOMAIN 的尾部斜杠被去掉', () => {
        const env = freshEnv();
        env.merge({ TELEGRAM_API_DOMAIN: 'https://api.telegram.org/', DATABASE: {} });
        expect(env.TELEGRAM_API_DOMAIN).toBe('https://api.telegram.org');
    });
});

describe('自定义命令注册', () => {
    it('cUSTOM_COMMAND_ 前缀生成 /命令', () => {
        const env = freshEnv();
        env.merge({
            CUSTOM_COMMAND_foo: 'echo hi',
            COMMAND_DESCRIPTION_foo: '测试命令',
            COMMAND_SCOPE_foo: 'all_private_chats, all_group_chats',
            DATABASE: {},
        });
        expect(env.CUSTOM_COMMAND['/foo']).toEqual({
            value: 'echo hi',
            description: '测试命令',
            scope: ['all_private_chats', 'all_group_chats'],
        });
    });

    it('pLUGIN_COMMAND_ 前缀生成 /命令', () => {
        const env = freshEnv();
        env.merge({ PLUGIN_COMMAND_bar: 'plugin', DATABASE: {} });
        expect(env.PLUGINS_COMMAND['/bar'].value).toBe('plugin');
    });

    it('pLUGIN_ENV_ 前缀收集插件环境变量', () => {
        const env = freshEnv();
        env.merge({ PLUGIN_ENV_myplugin: 'secret', DATABASE: {} });
        expect(env.PLUGINS_ENV.myplugin).toBe('secret');
    });
});

describe('系统提示词默认值', () => {
    it('未显式配置时按语言填入默认提示词', () => {
        const env = freshEnv();
        env.merge({ LANGUAGE: 'zh-hans', DATABASE: {} });
        expect(env.USER_CONFIG.SYSTEM_INIT_MESSAGE).toBeTruthy();
        expect(env.USER_CONFIG.SYSTEM_INIT_MESSAGE).toContain('格赖斯');
    });

    it('显式配置时保留用户值', () => {
        const env = freshEnv();
        env.merge({
            SYSTEM_INIT_MESSAGE: '我的自定义提示',
            LANGUAGE: 'zh-hans',
            DATABASE: {},
        });
        expect(env.USER_CONFIG.SYSTEM_INIT_MESSAGE).toBe('我的自定义提示');
    });
});
