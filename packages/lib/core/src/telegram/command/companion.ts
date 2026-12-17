import type { WorkerContext } from '#/config';
import type { CommandHandler } from './types';
import type * as Telegram from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { TELEGRAM_AUTH_CHECKER } from '../auth';
import { companionEnabled as enabled } from '../companion/access';
import { companionStatus, setMuted } from '../companion/scheduler';
import { MessageSender } from '../sender';

function chatKey(message: Telegram.Message, context: WorkerContext): string {
    return `${context.SHARE_CONTEXT.botId}:${message.chat.id}`;
}
abstract class CompanionAdmin {
    needAuth = TELEGRAM_AUTH_CHECKER.adminOnly;
    allowGroupAdmins = true;
}

export class MuteCompanionCommandHandler extends CompanionAdmin implements CommandHandler {
    command = '.闭嘴';
    scopes = [];
    adminOnly = true;
    handle = async (message: Telegram.Message, subcommand: string, context: WorkerContext): Promise<Response> => {
        const sender = MessageSender.forCommand(context, message);
        if (!enabled(message)) return sender.sendPlainText('群友模式未在本群启用');
        const arg = subcommand.trim();
        const minutes = arg ? Number(arg) : 'permanent';
        if (minutes !== 'permanent' && (!Number.isSafeInteger(minutes) || minutes < 1 || minutes > 7 * 24 * 60)) {
            return sender.sendPlainText('用法：.闭嘴（永久静音）或 .闭嘴 分钟数（1～10080），发送 .说话 解除静音。');
        }
        const until = await setMuted(chatKey(message, context), minutes, message.message_id);
        if (until === 'permanent') return sender.sendPlainText('已永久暂停本群主动插话。发送 .说话 可恢复。');
        return sender.sendPlainText(`已闭嘴 ${minutes} 分钟，直到 ${new Date(until).toLocaleString('zh-CN')}`);
    };
}

export class SpeakCompanionCommandHandler extends CompanionAdmin implements CommandHandler {
    command = '.说话';
    scopes = [];
    adminOnly = true;
    handle = async (message: Telegram.Message, _subcommand: string, context: WorkerContext): Promise<Response> => {
        const sender = MessageSender.forCommand(context, message);
        if (!enabled(message)) return sender.sendPlainText('群友模式未在本群启用');
        await setMuted(chatKey(message, context), 0, message.message_id);
        return sender.sendPlainText('已解除静音。');
    };
}

type CompanionStatus = Awaited<ReturnType<typeof companionStatus>>;

function duration(seconds: number): string {
    const parts = [Math.floor(seconds / 86400), Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60];
    const units = ['天', '小时', '分', '秒'];
    return parts.map((value, i) => value ? `${value}${units[i]}` : '').join('') || '0秒';
}

function activity(status: CompanionStatus): string {
    if (!status.proactive) return '⚪ 主动插话已关闭';
    if (!status.polling) return '⚪ 仅长轮询支持主动插话';
    if (status.muted_until !== null) return '🔇 主动插话已暂停';
    if (status.sent_last_hour >= ENV.GROUP_PROACTIVE_MAX_PER_HOUR) return '⏸ 主动发言已达上限';
    if (status.gate_calls_hour >= ENV.GROUP_PROACTIVE_GATE_MAX_PER_HOUR
        || status.gate_calls_day >= ENV.GROUP_PROACTIVE_GATE_MAX_PER_DAY
        || status.gate_tokens_day >= ENV.GROUP_PROACTIVE_GATE_DAILY_TOKEN_CAP) return '⏸ 插话判断已达上限';
    if (status.cooldown_sec > 0) return '⏳ 主动插话冷却中';
    if (status.dry_run) return '👀 只判断，不主动发言';
    return '🟢 主动插话待命';
}

function usage(label: string, used: number, limit: number, unit: string): string {
    const cap = used >= limit ? '（已达上限）' : '';
    return `${label}：${used.toLocaleString('zh-CN')} / ${limit.toLocaleString('zh-CN')} ${unit}${cap}`;
}

function statusPanel(status: CompanionStatus): string {
    const until = status.muted_until;
    let mute = '未静音';
    if (until === 'permanent') mute = '永久静音';
    else if (until !== null) {
        const remaining = Math.max(0, Math.ceil((until - Date.now()) / 1000));
        const expiry = new Date(until).toLocaleString('zh-CN', { timeZoneName: 'short' });
        mute = `定时静音，剩余 ${duration(remaining)}\n解除时间：${expiry}`;
    }
    const lines = [
        '🤖 AI 群友状态',
        activity(status),
        '',
        `运行方式：${status.polling ? '长轮询' : 'Webhook'} · ${status.dry_run ? '影子模式' : '正式模式'}`,
        `插话开关：${status.proactive ? '已开启' : '已关闭'}`,
        `静音状态：${mute}`,
        `发言冷却：${status.cooldown_sec ? `剩余 ${duration(status.cooldown_sec)}` : '无'}`,
        `判断模型：${ENV.GROUP_PROACTIVE_GATE_MODEL ? '单独指定' : '跟随聊天模型'}`,
        '',
        '🕒 近 1 小时 · 已用 / 上限',
        usage('主动发言', status.sent_last_hour, ENV.GROUP_PROACTIVE_MAX_PER_HOUR, '次'),
        usage('插话判断', status.gate_calls_hour, ENV.GROUP_PROACTIVE_GATE_MAX_PER_HOUR, '次'),
        usage('生图与改图', status.images_hour, ENV.GROUP_AUTO_IMAGE_MAX_PER_HOUR, '张'),
        '',
        '📊 近 24 小时 · 已用 / 上限',
        usage('插话判断', status.gate_calls_day, ENV.GROUP_PROACTIVE_GATE_MAX_PER_DAY, '次'),
        usage('判断用量', status.gate_tokens_day, ENV.GROUP_PROACTIVE_GATE_DAILY_TOKEN_CAP, 'Token'),
        usage('生图与改图', status.images_day, ENV.GROUP_AUTO_IMAGE_MAX_PER_DAY, '张'),
    ];
    if (until !== null) lines.push('', '💡 发送 .说话 可解除静音');
    return lines.join('\n');
}

export class CompanionStatusCommandHandler extends CompanionAdmin implements CommandHandler {
    command = '.群友状态';
    scopes = [];
    adminOnly = true;
    handle = async (message: Telegram.Message, _subcommand: string, context: WorkerContext): Promise<Response> => {
        const sender = MessageSender.forCommand(context, message);
        if (!enabled(message)) return sender.sendPlainText('群友模式未在本群启用');
        const status = await companionStatus(chatKey(message, context));
        return sender.sendPlainText(statusPanel(status));
    };
}
