import type * as Telegram from 'telegram-bot-api-types';
import type { UpdateHandler } from './types';
import { WorkerContext } from '#/config';
import { extractImageFileID } from '../chat';
import { collectMediaGroup, recordMediaGroupImages } from '../chat/media-group';
import { recordChatMessage } from '../chat/reply-thread';
import { knownCommands } from '../command';
import { parseCommand } from '../command/parse';
import { CompanionRouter } from '../companion';
import { GroupMention } from './group';
import {
    AdminMenuSync,
    BotSenderFilter,
    CallbackQueryHandler,
    ChatHandler,
    CommandHandler,
    EnvChecker,
    MessageFilter,
    OldMessageFilter,
    SaveLastMessage,
    Update2MessageHandler,
    WhiteListFilter,
} from './handlers';
import { ImageEditHandler } from './image-edit';

// 消息处理中间件
const SHARE_HANDLER: UpdateHandler[] = [
    // 检查环境是否准备好: DATABASE
    new EnvChecker(),
    // 过滤非白名单用户, 提前过滤减少KV消耗
    new WhiteListFilter(),
    // 回调处理
    new CallbackQueryHandler(),
    // 消息处理
    new Update2MessageHandler([
        // 忽略来自其他 bot 的消息(避免 bot 间互相触发)
        new BotSenderFilter(),
        // 过滤不支持的消息(抛出异常结束消息处理)
        new MessageFilter(),
        // 管理员菜单同步(方案B): 白名单用户在私聊发消息时, 动态为其设置专属命令菜单
        // (普通用户私聊只显示普通命令, 白名单用户通过 BotCommandScopeChat 显示完整菜单)
        // 放在 GroupMention 之前, 确保白名单用户任何私聊消息都能触发同步
        new AdminMenuSync(),
        // 处理群消息，判断是否需要响应此条消息
        new GroupMention(),
        // 忽略旧消息
        new OldMessageFilter(),
        // DEBUG: 保存最后一条消息,按照需求自行调整此中间件位置
        new SaveLastMessage(),
        // 处理命令消息
        new CommandHandler(),
        new CompanionRouter(),
        // 回复 bot 生成图直接二次编辑(图生图): 先于普通聊天, 命中则拦截
        new ImageEditHandler(),
        // 与llm聊天
        new ChatHandler(),
    ]),
];

export async function handleUpdate(token: string, update: Telegram.Update, requestStartedAt = Date.now()): Promise<Response | null> {
    let context: WorkerContext | null;
    try {
        context = await WorkerContext.from(token, update, requestStartedAt);
    } catch (e) {
        // 诊断日志: 记录 WorkerContext.from 构造期间的异常
        console.error('[diag] WorkerContext.from 异常:', (e as Error).message, '\nstack:', (e as Error).stack);
        return new Response(JSON.stringify({
            message: (e as Error).message,
            stack: (e as Error).stack,
        }), { status: 500 });
    }
    // 非消息/回调类型的 update, 直接返回 200(不处理, 不报错, 不触发 Telegram 重试)
    if (context === null) {
        return null;
    }
    // 先记录这条消息(含群里没 @bot 的消息、白名单外用户的消息),
    // 供讨论串(回复链)回溯拼出完整上下文。放在所有中间件之前,
    // 尽量记录一切能看到的消息。
    // UpdateContext 只识别 message / callback_query, channel_post 的 chatID 恒为 undefined
    // 会在 WorkerContext.from 里被丢弃, 这里不需要再考虑它。
    const rawMessage = update.message;
    if (rawMessage) {
        recordChatMessage(rawMessage);
        // 相册在 Bot API 里是 N 条独立 update: 入口先把每张图登记到相册缓存,
        // 包括迟到成员：即使整组已处理，也登记素材，方便之后明确引用整组。
        if (rawMessage.media_group_id) {
            const albumFileId = extractImageFileID(rawMessage);
            if (albumFileId) {
                recordMediaGroupImages(rawMessage.media_group_id, [albumFileId], rawMessage.chat.id, context.SHARE_CONTEXT.botId);
            }
        }
    }
    for (const handler of SHARE_HANDLER) {
        try {
            if (handler instanceof Update2MessageHandler && update.message?.media_group_id) {
                const original = update.message;
                const album = await collectMediaGroup(original, undefined, `${context.SHARE_CONTEXT.botId}`);
                if (!album.some(item => item.message_id === original.message_id))
                    return null;
                const commands = album.filter((item) => {
                    const text = (item.text || item.caption || '').trim();
                    const parsed = parseCommand(text);
                    return knownCommands().has(text) || (parsed && knownCommands().has(parsed.command));
                });
                // 明确生图命令接管整组，不能被另一成员的 /chat 或普通 caption 抢先。
                const command = commands.find(item => ['/img', '.生图'].includes(parseCommand(item.text || item.caption || '')?.command || '')) ?? commands[0];
                const selected = command ?? album.find(item => item.text || item.caption) ?? album[0];
                update = { ...update, message: { ...selected, reply_to_message: selected.reply_to_message ?? album.find(item => item.reply_to_message)?.reply_to_message } };
                context = await WorkerContext.from(token, update, requestStartedAt);
                if (!context)
                    return null;
                context.albumMessages = album;
            }
            const result = await handler.handle(update, context);
            if (result) {
                return result;
            }
        } catch (e) {
            // 诊断日志: 记录穿透到顶层的异常, 定位消息处理中断的根因
            console.error('[diag] handleUpdate 异常:', (e as Error).message, '\nstack:', (e as Error).stack);
            return new Response(JSON.stringify({
                message: (e as Error).message,
                stack: (e as Error).stack,
            }), { status: 500 });
        }
    }
    return null;
}
