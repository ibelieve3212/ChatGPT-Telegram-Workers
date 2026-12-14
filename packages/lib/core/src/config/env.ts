import type { I18n } from '#/i18n';
import type { APIGuardBinding, KVNamespaceBinding, WorkerAIBinding } from './binding';
import type { AgentUserConfig, AgentUserConfigKey } from './config';
import { loadI18n } from '#/i18n';
import { AgentShareConfig, DefineKeys, EnvironmentConfig, ImageGenConfig, OpenAIConfig } from './config';
import { ConfigMerger } from './merger';
import { BUILD_TIMESTAMP, BUILD_VERSION } from './version';

export interface CommandConfig {
    value: string;
    description?: string | null;
    scope?: string[] | null;
}

function createAgentUserConfig(): AgentUserConfig {
    return Object.assign(
        {},
        new DefineKeys(),
        new AgentShareConfig(),
        new OpenAIConfig(),
        new ImageGenConfig(),
    );
}

function fixApiBase(base: string): string {
    return base.replace(/\/+$/, '');
}

export const ENV_KEY_MAPPER: Record<string, AgentUserConfigKey> = {
    CHAT_MODEL: 'OPENAI_CHAT_MODEL',
    API_KEY: 'OPENAI_API_KEY',
};

// 导出供测试: merge() 是配置解析的唯一入口, 需要独立实例隔离验证
export class Environment extends EnvironmentConfig {
    // -- 版本数据 --
    //
    // 当前版本
    BUILD_TIMESTAMP = BUILD_TIMESTAMP;
    // 当前版本 commit id
    BUILD_VERSION = BUILD_VERSION;

    // -- 基础配置 --
    I18N: I18n = loadI18n();
    readonly PLUGINS_ENV: Record<string, string> = {};
    readonly USER_CONFIG: AgentUserConfig = createAgentUserConfig();
    readonly CUSTOM_COMMAND: Record<string, CommandConfig> = {};
    readonly PLUGINS_COMMAND: Record<string, CommandConfig> = {};

    AI_BINDING: WorkerAIBinding | null = null;
    API_GUARD: APIGuardBinding | null = null;

    DATABASE: KVNamespaceBinding = null as any;

    constructor() {
        super();
        this.merge = this.merge.bind(this);
    }

    merge(source: any) {
        // 全局对象
        this.AI_BINDING = source.AI;
        this.DATABASE = source.DATABASE;
        this.API_GUARD = source.API_GUARD;

        // 绑定自定义命令
        this.mergeCommands(
            'CUSTOM_COMMAND_',
            'COMMAND_DESCRIPTION_',
            'COMMAND_SCOPE_',
            source,
            this.CUSTOM_COMMAND,
        );

        // 绑定插件命令
        this.mergeCommands(
            'PLUGIN_COMMAND_',
            'PLUGIN_DESCRIPTION_',
            'PLUGIN_SCOPE_',
            source,
            this.PLUGINS_COMMAND,
        );

        // 绑定插件环境变量
        const pluginEnvPrefix = 'PLUGIN_ENV_';
        for (const key of Object.keys(source)) {
            if (key.startsWith(pluginEnvPrefix)) {
                const plugin = key.substring(pluginEnvPrefix.length);
                this.PLUGINS_ENV[plugin] = source[key];
            }
        }

        // 合并环境变量
        ConfigMerger.merge(this, source, [
            'BUILD_TIMESTAMP',
            'BUILD_VERSION',
            'I18N',
            'PLUGINS_ENV',
            'USER_CONFIG',
            'CUSTOM_COMMAND',
            'PLUGINS_COMMAND',
            'DATABASE',
            'API_GUARD',
        ]);
        ConfigMerger.merge(this.USER_CONFIG, source);
        this.migrateOldEnv(source);
        this.fixAgentUserConfigApiBase();
        this.USER_CONFIG.DEFINE_KEYS = [];
        this.I18N = loadI18n(this.LANGUAGE.toLowerCase());
        // 按语言填充默认系统提示词(用户显式配置 SYSTEM_INIT_MESSAGE 时优先使用用户值)
        if (!this.USER_CONFIG.SYSTEM_INIT_MESSAGE) {
            this.USER_CONFIG.SYSTEM_INIT_MESSAGE = this.I18N?.env?.system_init_message || null;
        }
    }

    private mergeCommands(prefix: string, descriptionPrefix: string, scopePrefix: string, source: any, target: Record<string, CommandConfig>) {
        for (const key of Object.keys(source)) {
            if (key.startsWith(prefix)) {
                const cmd = key.substring(prefix.length);
                target[`/${cmd}`] = {
                    value: source[key],
                    description: source[`${descriptionPrefix}${cmd}`],
                    scope: source[`${scopePrefix}${cmd}`]?.split(',').map((s: string) => s.trim()),
                };
            }
        }
    }

    private migrateOldEnv(source: any) {
        // 兼容旧版 TELEGRAM_TOKEN
        if (source.TELEGRAM_TOKEN && !this.TELEGRAM_AVAILABLE_TOKENS.includes(source.TELEGRAM_TOKEN)) {
            if (source.BOT_NAME && this.TELEGRAM_AVAILABLE_TOKENS.length === this.TELEGRAM_BOT_NAME.length) {
                this.TELEGRAM_BOT_NAME.push(source.BOT_NAME);
            }
            this.TELEGRAM_AVAILABLE_TOKENS.push(source.TELEGRAM_TOKEN);
        }

        // 兼容旧版 OPENAI_API_DOMAIN / CHAT_MODEL:
        // 判定依据必须是"用户有没有显式配新的", 而不是"当前值是否为空"。
        // OpenAIConfig 带默认值(api.openai.com/v1、gpt-4o-mini), 用后者判断
        // 会永远为 false, 旧变量被静默忽略。
        const hasNew = (key: string): boolean => source[key] !== undefined && source[key] !== null && source[key] !== '';
        if (source.OPENAI_API_DOMAIN && !hasNew('OPENAI_API_BASE')) {
            this.USER_CONFIG.OPENAI_API_BASE = `${source.OPENAI_API_DOMAIN}/v1`;
        }

        // 兼容旧版API_KEY
        if (source.API_KEY && !hasNew('OPENAI_API_KEY') && this.USER_CONFIG.OPENAI_API_KEY.length === 0) {
            this.USER_CONFIG.OPENAI_API_KEY = source.API_KEY.split(',');
        }

        // 兼容旧版CHAT_MODEL
        if (source.CHAT_MODEL && !hasNew('OPENAI_CHAT_MODEL')) {
            this.USER_CONFIG.OPENAI_CHAT_MODEL = source.CHAT_MODEL;
        }
    }

    private fixAgentUserConfigApiBase() {
        const keys: AgentUserConfigKey[] = [
            'OPENAI_API_BASE',
        ];
        for (const key of keys) {
            const base = this.USER_CONFIG[key];
            if (this.USER_CONFIG[key] && typeof base === 'string') {
                (this.USER_CONFIG as Record<string, any>)[key] = fixApiBase(base);
            }
        }
        this.TELEGRAM_API_DOMAIN = fixApiBase(this.TELEGRAM_API_DOMAIN);
    }
}

export const ENV = new Environment();
