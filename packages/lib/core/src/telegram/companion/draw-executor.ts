import type { WorkerContext } from '#/config';
import type { Message } from 'telegram-bot-api-types';
import type { CompanionOutput } from './draw-parser';
import type { FeedEntry } from './feed';
import { loadImageGen } from '#/agent';
import { ENV } from '#/config';
import { downloadImageBlob } from '../chat';
import { isGeneratedImage, recordGeneratedImage } from '../chat/generated-images';
import { saveBotReplyGroup } from '../chat/replyGroup';
import { MessageSender } from '../sender';
import { companionEnabled } from './access';
import { withImageBudget } from './budget';
import { classifyEditIntent, wantsDrawing } from './edit-intent';
import { feedKey, projectMessage, recordEntry } from './feed';

export type DrawSource = 'mentioned' | 'edit_reply' | 'unmentioned_request' | 'proactive_meme';
export interface DrawRequest {
    output: Extract<CompanionOutput, { kind: 'draw' }>;
    source: DrawSource;
    visible: FeedEntry[];
    isCurrent?: () => boolean;
}

export function sourceAllowed(source: DrawSource): boolean {
    if (!ENV.GROUP_AUTO_IMAGE_ENABLE) return false;
    if (source === 'mentioned' || source === 'edit_reply') return true;
    if (!ENV.IS_POLLING_MODE || !ENV.GROUP_PROACTIVE_ENABLE || ENV.GROUP_PROACTIVE_DRY_RUN) return false;
    return (source === 'unmentioned_request' && ENV.GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE)
        || (source === 'proactive_meme' && ENV.GROUP_AUTO_IMAGE_PROACTIVE_ENABLE);
}

export function resolveFiles(refs: number[], visible: FeedEntry[]): string[] {
    if (refs.length > 4 || new Set(refs).size !== refs.length) throw new Error('Invalid references');
    const files = new Set<string>();
    for (const id of refs) {
        const entry = visible.find(item => item.id === id || item.albumIds.includes(id));
        if (!Number.isSafeInteger(id) || id < 1 || !entry?.files.length) throw new Error('Missing image');
        for (const file of entry.files) files.add(file);
    }
    if (files.size > 4) throw new Error('Too many images');
    return [...files];
}

export function generatedImageOutput(prompt: string, refs: number[] = []): Extract<CompanionOutput, { kind: 'draw' }> {
    return { kind: 'draw', prompt, refs, text: '' };
}

export async function executeDrawAction(request: DrawRequest, message: Message, context: WorkerContext): Promise<Response> {
    const { source, output, visible } = request;
    const { botId, botToken } = context.SHARE_CONTEXT;
    const key = feedKey(botId, message);
    const proactive = source === 'unmentioned_request' || source === 'proactive_meme';
    const check = () => {
        if (!companionEnabled(message) || !sourceAllowed(source) || (proactive && !request.isCurrent?.())) throw new Error('Inactive draw');
    };
    check();
    const agent = loadImageGen(context.USER_CONFIG);
    if (!agent || !context.USER_CONFIG.IMAGE_API_BASE || !context.USER_CONFIG.IMAGE_API_KEY) throw new Error('No image provider');
    const input = (message.text || message.caption || '').trim();
    const { prompt, refs } = output;
    if (!input || /<\/?draw|`/i.test(input) || prompt.trim().length < 2 || prompt.length > 1500) throw new Error('Invalid intent');
    const edit = classifyEditIntent(input) === 'edit';
    const parent = message.reply_to_message;
    if (source === 'edit_reply') {
        if (!ENV.IMAGE_EDIT_ON_REPLY || !edit || !parent || parent.from?.id !== botId || feedKey(botId, parent) !== key
            || !refs.includes(parent.message_id) || !await isGeneratedImage(parent, context)) throw new Error('Invalid image reply');
    } else if (source !== 'proactive_meme' && !wantsDrawing(input) && !edit) {
        throw new Error('No explicit drawing request');
    }
    if ((edit || /(?:这张|底图|原图|图#\d)/.test(input)) && !refs.length) throw new Error('Missing edit reference');
    const ids = resolveFiles(refs, visible.filter(item => item.topic === key));
    const sender = MessageSender.fromMessage(botToken, message);
    check();
    const result = await withImageBudget(message, context, proactive, async submitted => {
        check();
        await sender.api.sendChatAction({ chat_id: message.chat.id, message_thread_id: message.message_thread_id, action: 'upload_photo' }).catch(() => undefined);
        const images: Blob[] = [];
        for (const id of ids) {
            check();
            images.push(await downloadImageBlob(id, context));
        }
        check();
        return agent.request(prompt, context.USER_CONFIG, images.length > 1 ? images : images[0], submitted);
    });
    sender.onDelivered = (sent) => {
        if (feedKey(botId, sent) !== key || !sent.photo?.length) return;
        const entry = projectMessage(botId, sent, true);
        entry.text = `${entry.text} [画面：${prompt.slice(0, 100)}]`.trim();
        recordEntry(key, entry);
    };
    try {
        check();
        const response = await sender.sendPhoto(result, { caption: output.text.slice(0, 900) || undefined });
        await recordGeneratedImage(response, message, context);
        return response;
    } finally {
        await saveBotReplyGroup(context, sender.getSentMessageIds());
    }
}
