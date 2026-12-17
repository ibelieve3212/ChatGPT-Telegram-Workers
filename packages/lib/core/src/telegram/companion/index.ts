import type { WorkerContext } from '#/config';
import type { Message } from 'telegram-bot-api-types';
import type { MessageHandler } from '../handler/types';
import { ENV } from '#/config';
import { isGeneratedImage } from '../chat/generated-images';
import { parseCommand } from '../command/parse';
import { claimMessage } from '../handler/dedup';
import { StopMessageHandling } from '../handler/types';
import { companionEnabled } from './access';
import { triggerKey } from './budget';
import { executeDrawAction, generatedImageOutput } from './draw-executor';
import { classifyEditIntent } from './edit-intent';
import { feedKey, projectMessage, recordEntry } from './feed';
import { generateReply, sendReply } from './reply';
import { beginCandidateClaim, enqueueCandidate, messageOrder, noteHumanReply, notePassiveTurn, superseded } from './scheduler';

export class CompanionRouter implements MessageHandler {
    async handle(message: Message, context: WorkerContext): Promise<Response | null> {
        if (!companionEnabled(message)) return null;
        const text = (message.text || message.caption || '').trim();
        if (parseCommand(text)) throw new StopMessageHandling('Ignore unhandled companion command');
        const { botId } = context.SHARE_CONTEXT;
        const chat = `${botId}:${message.chat.id}`;
        const key = feedKey(botId, message);
        const current = projectMessage(botId, message, false, context.albumMessages);
        recordEntry(key, current);
        if (context.companionTrigger === 'proactive_candidate') {
            if (!ENV.IS_POLLING_MODE || !ENV.GROUP_PROACTIVE_ENABLE)
                throw new StopMessageHandling('Companion feed recorded only');
            const order = messageOrder(message, context);
            if (superseded(key, order)) throw new StopMessageHandling('Companion candidate predates passive turn');
            const pending = beginCandidateClaim(key);
            try {
                const claimed = await claimMessage(`companion-proactive:${chat}:${triggerKey(message)}`, undefined, undefined, true);
                if (!claimed) throw new StopMessageHandling('Duplicate companion candidate');
                if (pending.signal.aborted || superseded(key, order)) throw new StopMessageHandling('Companion candidate cancelled during claim');
                await enqueueCandidate(message, context, pending.signal);
            } catch (e) {
                if (e instanceof StopMessageHandling) throw e;
                console.error('[companion] 候选认领或静音状态读取失败，停止本次主动调度:', e);
                throw new StopMessageHandling('Companion claim failed');
            } finally {
                pending.finish();
            }
            throw new StopMessageHandling('Handled as companion candidate');
        }
        if (ENV.IS_POLLING_MODE && ENV.GROUP_PROACTIVE_ENABLE) notePassiveTurn(key, message.message_id);
        const parent = message.reply_to_message;
        const own = parent?.from?.id === botId && feedKey(botId, parent) === key;
        if (own) await noteHumanReply(chat).catch(() => console.warn('[companion] cooldown reset failed'));
        try {
            const generated = !!(own && parent.photo?.length && await isGeneratedImage(parent, context));
            if (generated && parent) {
                const intent = classifyEditIntent(text);
                if (intent === 'skip') throw new StopMessageHandling('Companion image reaction skipped');
                if (intent === 'clarify') return await sendReply('想怎么改？比如加副墨镜，或者换成水彩风。', message, context);
                if (intent === 'edit' && ENV.IMAGE_EDIT_ON_REPLY) {
                    const refs = [parent.message_id];
                    if (current.files.length) refs.push(current.id);
                    return await executeDrawAction({ output: generatedImageOutput(text, refs), source: 'edit_reply',
                        visible: [projectMessage(botId, parent, true), current] }, message, context);
                }
            }
            const result = await generateReply(message, context, undefined, generated);
            if (result) return result;
            throw new StopMessageHandling('Companion skipped');
        } catch (e) {
            if (e instanceof StopMessageHandling) throw e;
            console.warn('[companion] passive reply failed', { message_id: current.id });
            throw new StopMessageHandling('Companion reply failed');
        }
    }
}
