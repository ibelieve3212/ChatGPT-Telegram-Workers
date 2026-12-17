import type { WorkerContext } from '#/config';
import type { RequestTemplate } from '@chatgpt-telegram-workers/plugins';
import type * as Telegram from 'telegram-bot-api-types';
import type { CommandHandler } from './types';
import { ENV } from '#/config';
import { executeRequest, formatInput } from '@chatgpt-telegram-workers/plugins';
import { createTelegramBotAPI } from '../api';
import { ADMIN_AUTH_MARK, isAdminUserId, isAnonymousAdminMessage, isGroupChat } from '../auth';
import { saveBotReplyGroup } from '../chat/replyGroup';
import { companionEnabled } from '../companion/access';
import { withPending } from '../pending';
import { MessageSender } from '../sender';
import { loadChatRoleWithContext } from './auth';
import { AvCommandHandler, DotAvCommandHandler } from './av';
import { CompanionStatusCommandHandler, MuteCompanionCommandHandler, SpeakCompanionCommandHandler } from './companion';
import { toSimplified } from './av/t2s';
import { matchesCommand, parseCommand } from './parse';
import {
    ChatCommandHandler,
    ClearCommandHandler,
    EchoCommandHandler,
    GenerateImageCommandHandler,
    HelpCommandHandler,
    ImgCommandHandler,
    ImgModelsCommandHandler,
    ModelsCommandHandler,
    NewCommandHandler,
    StartCommandHandler,
    SystemCommandHandler,
    VersionCommandHandler,
} from './system';

const SYSTEM_COMMANDS: CommandHandler[] = [
    new StartCommandHandler(),
    new NewCommandHandler(),
    new ChatCommandHandler(),
    new ImgCommandHandler(),
    new GenerateImageCommandHandler(),
    new VersionCommandHandler(),
    new SystemCommandHandler(),
    new ModelsCommandHandler(),
    new ImgModelsCommandHandler(),
    new AvCommandHandler(),
    new DotAvCommandHandler(),
    new HelpCommandHandler(),
    new ClearCommandHandler(),
];

const COMPANION_COMMANDS: CommandHandler[] = [
    new MuteCompanionCommandHandler(),
    new SpeakCompanionCommandHandler(),
    new CompanionStatusCommandHandler(),
];

/**
 * Telegram BotCommand.command 的硬约束(官方文档):
 *   1-32 字符, 只能包含小写英文字母、数字和下划线; 不能带前导 '/'。
 * 违反时 setMyCommands 整个请求被拒 —— 是所有菜单都注册不上, 不是只跳过那一条。
 * 返回 null 表示该命令无法注册到菜单(如中文别名、点号命令)。
 */
export function toTelegramCommandName(command: string): string | null {
    const name = command.replace(/^[/.]/, '');
    return /^[a-z0-9_]{1,32}$/.test(name) ? name : null;
}

/**
 * 本 bot 已知的全部命令名(含系统/自定义/插件命令), 用于群聊命令拦截判断。
 * 动态汇总自三个来源, 增删命令时自动同步, 无需手动维护。
 */
export function knownCommands(): Set<string> {
    const set = new Set<string>();
    for (const cmd of SYSTEM_COMMANDS) {
        set.add(cmd.command);
    }
    for (const key in ENV.CUSTOM_COMMAND) {
        set.add(key);
    }
    for (const key in ENV.PLUGINS_COMMAND) {
        set.add(key);
    }
    return set;
}

async function handleSystemCommand(message: Telegram.Message, raw: string, command: CommandHandler, context: WorkerContext): Promise<Response> {
    const sender = MessageSender.forCommand(context, message);
    try {
        const chatId = message.chat.id;
        const speakerId = message.from?.id || chatId;
        const chatType = message.chat.type;
        // 如果存在权限条件
        if (command.needAuth) {
            const roleList = command.needAuth(chatType);
            if (roleList) {
                let allowed = false;
                // 管理员模式
                if (roleList.includes(ADMIN_AUTH_MARK)) {
                    const isAdmin = isAdminUserId(speakerId);
                    if (isAdmin === true || isAnonymousAdminMessage(speakerId, chatType)) {
                        // 白名单管理员 或 群聊匿名管理员发言(Telegram 匿名发言仅管理员可用)
                        allowed = true;
                    } else {
                        // 全局命令仅在未配置白名单时回退。显式允许群管的命令始终按本群角色判断。
                        if (!isGroupChat(chatType) || !message.from || (isAdmin === false && !command.allowGroupAdmins)) {
                            return sender.sendPlainText('ERROR: Permission denied, admin only');
                        }
                        const chatRole = await loadChatRoleWithContext(chatId, speakerId, context).catch(() => null);
                        if (chatRole === null) {
                            return sender.sendPlainText('ERROR: Get chat role failed');
                        }
                        if (chatRole !== 'administrator' && chatRole !== 'creator') {
                            return sender.sendPlainText('ERROR: Permission denied, admin only');
                        }
                        allowed = true;
                    }
                } else {
                    // 普通角色鉴权(如 shareModeGroup)
                    const chatRole = await loadChatRoleWithContext(chatId, speakerId, context);
                    if (chatRole === null) {
                        return sender.sendPlainText('ERROR: Get chat role failed');
                    }
                    if (!roleList.includes(chatRole)) {
                        return sender.sendPlainText(`ERROR: Permission denied, need ${roleList.join(' or ')}`);
                    }
                    allowed = true;
                }
                if (!allowed) {
                    return sender.sendPlainText('ERROR: Permission denied');
                }
            }
        }
    } catch (e) {
        return sender.sendPlainText(`ERROR: ${(e as Error).message}`);
    }
    const subcommand = raw.substring(command.command.length).trim();
    try {
        // 只有声明了 pending 的慢命令(生图/av)才发"已收到"占位,
        // 瞬时命令不声明, 避免占位消息发了又删、闪一下
        return await withPending(
            sender,
            message,
            () => command.handle(message, subcommand, context),
            command.pending ?? false,
            context,
        );
    } catch (e) {
        return sender.sendPlainText(`ERROR: ${(e as Error).message}`);
    }
}

async function handlePluginCommand(message: Telegram.Message, command: string, raw: string, template: RequestTemplate, context: WorkerContext): Promise<Response> {
    const sender = MessageSender.forCommand(context, message);
    try {
        const subcommand = raw.substring(command.length).trim();
        if (template.input?.required && !subcommand) {
            throw new Error('Missing required input');
        }
        const DATA = formatInput(subcommand, template.input?.type);
        // 插件命令是一次外部 HTTP 请求, 快的几百毫秒、慢的几十秒, 同样交给分发器兜住
        return await withPending(sender, message, async () => {
            const { type, content } = await executeRequest(template, {
                DATA,
                ENV: ENV.PLUGINS_ENV,
            });
            switch (type) {
                case 'image':
                    return sender.sendPhoto(content);
                case 'html':
                    return sender.sendRichText(content, 'HTML');
                case 'markdown':
                    return sender.sendRichText(content, 'Markdown');
                case 'text':
                default:
                    return sender.sendPlainText(content);
            }
        }, {}, context);
    } catch (e) {
        const help = ENV.PLUGINS_COMMAND[command].description;
        return sender.sendPlainText(`ERROR: ${(e as Error).message}${help ? `\n${help}` : ''}`);
    }
}

/**
 * 命令头也认繁体: /生圖 -> /生图, .生圖 -> .生图。
 * 只转第一个空格前的命令名, 后面的正文一个字都不动。
 */
export function normalizeCommandHead(text: string): string {
    const value = text.trim();
    const boundary = value.search(/\s/);
    const head = boundary < 0 ? value : value.slice(0, boundary);
    if (!/^[/.]/.test(head)) {
        return text;
    }
    const simplified = toSimplified(head);
    if (simplified === head) {
        return text;
    }
    return boundary < 0 ? simplified : simplified + value.slice(boundary);
}

export async function handleCommandMessage(message: Telegram.Message, context: WorkerContext): Promise<Response | null> {
    let text = normalizeCommandHead((message.text || message.caption || '').trim());
    context.commandReplyIds = new Set();

    const parsed = parseCommand(text);
    if (parsed?.suffix) {
        let name = context.SHARE_CONTEXT.botName;
        if (!name)
            name = (await createTelegramBotAPI(context.SHARE_CONTEXT.botToken).getMeWithReturns()).result.username || null;
        if (!name || parsed.suffix.toLowerCase() !== name.toLowerCase())
            return new Response(null, { status: 200 });
        text = parsed.command + (parsed.args ? ` ${parsed.args}` : '');
        if (message.text) {
            message.text = text;
        } else {
            message.caption = text;
        }
    }
    if (ENV.CUSTOM_COMMAND[text]) {
        // 替换自定义命令为系统命令
        text = ENV.CUSTOM_COMMAND[text].value;
    }

    if (ENV.DEV_MODE) {
        // 插入调试命令
        SYSTEM_COMMANDS.push(new EchoCommandHandler());
    }

    // 查找插件命令
    for (const key in ENV.PLUGINS_COMMAND) {
        if (matchesCommand(text, key)) {
            let template = ENV.PLUGINS_COMMAND[key].value.trim();
            if (template.startsWith('http')) {
                template = await fetch(template).then(r => r.text());
            }
            try {
                const resp = await handlePluginCommand(message, key, text, JSON.parse(template), context);
                await recordCommandReply(resp, context);
                return resp;
            } finally {
                await saveBotReplyGroup(context, [...context.commandReplyIds]);
            }
        }
    }

    // 群友管理命令仅对启用的群可见，不污染其他群、私聊或命令菜单。
    const commands = companionEnabled(message) ? [...SYSTEM_COMMANDS, ...COMPANION_COMMANDS] : SYSTEM_COMMANDS;
    for (const cmd of commands) {
        if (matchesCommand(text, cmd.command)) {
            try {
                const resp = await handleSystemCommand(message, text, cmd, context);
                // /chat 正文已自行整轮登记；用法和鉴权错误仍由共享 ID 集合收集。
                if (cmd.command !== '/chat')
                    await recordCommandReply(resp, context);
                return resp;
            } finally {
                await saveBotReplyGroup(context, [...context.commandReplyIds]);
            }
        }
    }
    return null;
}

// 补登记不经过 MessageSender 的单条命令回复；分段发送由共享集合完整收集。
async function recordCommandReply(resp: Response, context: WorkerContext): Promise<void> {
    try {
        const json = await resp.clone().json() as Telegram.ResponseWithMessage;
        if (json?.ok && json.result?.message_id) {
            context.commandReplyIds?.add(json.result.message_id);
        }
    } catch {
        // 非 JSON 响应或解析失败, 忽略
    }
}

export function commandsBindScope(): Record<string, Telegram.SetMyCommandsParams> {
    const scopeCommandMap: Record<string, Telegram.BotCommand[]> = {
        all_private_chats: [],
        all_group_chats: [],
        all_chat_administrators: [],
    };
    for (const cmd of SYSTEM_COMMANDS) {
        if (ENV.HIDE_COMMAND_BUTTONS.includes(cmd.command)) {
            continue;
        }
        if (cmd.scopes) {
            for (const scope of cmd.scopes) {
                if (!scopeCommandMap[scope]) {
                    scopeCommandMap[scope] = [];
                }
                const desc = ENV.I18N.command.help[cmd.command.substring(1)] || '';
                const name = toTelegramCommandName(cmd.command);
                if (desc && name) {
                    scopeCommandMap[scope].push({
                        command: name,
                        description: desc,
                    });
                }
            }
        }
    }
    for (const list of [ENV.CUSTOM_COMMAND, ENV.PLUGINS_COMMAND]) {
        for (const [cmd, config] of Object.entries(list)) {
            if (config.scope) {
                for (const scope of config.scope) {
                    // 方案B: 群聊不显示任何斜杠命令, 自定义命令也只注册到私聊
                    if (scope !== 'all_private_chats') {
                        continue;
                    }
                    const name = toTelegramCommandName(cmd);
                    if (!name) {
                        continue;
                    }
                    if (!scopeCommandMap[scope]) {
                        scopeCommandMap[scope] = [];
                    }
                    scopeCommandMap[scope].push({
                        command: name,
                        description: config.description || '',
                    });
                }
            }
        }
    }
    const result: Record<string, Telegram.SetMyCommandsParams> = {};
    for (const scope in scopeCommandMap) {
        result[scope] = {
            commands: scopeCommandMap[scope],
            scope: {
                type: scope,
            },
        };
    }
    return result;
}

// 构建 BotCommandScopeChat(chat_id=user_id) 的完整命令列表(普通命令 + 管理命令)
// 用于白名单用户在私聊中动态同步管理员专属菜单
// (普通命令 + 管理命令 + 注册在私聊 scope 的自定义命令)
export function commandsForChatMember(): Telegram.BotCommand[] {
    const list: Telegram.BotCommand[] = [];
    for (const cmd of SYSTEM_COMMANDS) {
        if (ENV.HIDE_COMMAND_BUTTONS.includes(cmd.command)) {
            continue;
        }
        // 跳过 scopes=[] 且非 adminOnly 的命令(未注册到任何菜单)
        if (cmd.scopes && cmd.scopes.length === 0 && !cmd.adminOnly) {
            continue;
        }
        const desc = ENV.I18N.command.help[cmd.command.substring(1)] || '';
        const name = toTelegramCommandName(cmd.command);
        if (desc && name) {
            list.push({
                command: name,
                description: desc,
            });
        }
    }
    for (const list2 of [ENV.CUSTOM_COMMAND, ENV.PLUGINS_COMMAND]) {
        for (const [cmd, config] of Object.entries(list2)) {
            // 自定义/插件命令: 仅包含注册在私聊 scope 的
            const scope = config.scope || [];
            if (scope.includes('all_private_chats')) {
                const desc = config.description || '';
                const name = toTelegramCommandName(cmd);
                if (desc && name) {
                    list.push({
                        command: name,
                        description: desc,
                    });
                }
            }
        }
    }
    return list;
}

export function commandsDocument(): { description: string; command: string }[] {
    return SYSTEM_COMMANDS.map((command) => {
        return {
            command: command.command,
            description: ENV.I18N.command.help[command.command.substring(1)] || '',
        };
    }).filter(item => item.description !== '');
}
