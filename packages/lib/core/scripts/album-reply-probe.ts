// 探针: 引用相册里的一张图提问时, 到底有几张图进了模型请求。
// 用法: tsx scripts/album-reply-probe.ts
import type * as Telegram from 'telegram-bot-api-types';
import { extractUserMessage } from '../src/telegram/chat';
import { getMediaGroupImageFileIds, recordMediaGroupImages } from '../src/telegram/chat/media-group';

// getFile 走真网, 探针只需要 URL 形状, 用假 fetch 顶上(不碰 Telegram)
globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    const fileId = /file_id=([^&]+)/.exec(url)?.[1] ?? 'unknown';
    return new Response(JSON.stringify({ ok: true, result: { file_path: `photos/${fileId}.jpg` } }), {
        headers: { 'content-type': 'application/json' },
    });
}) as typeof fetch;

const botId = 42;
const chatId = -1001;
const groupId = 'ALBUM_1';

function ctx() {
    return {
        USER_CONFIG: {},
        SHARE_CONTEXT: { botToken: '42:token', botId, chatId: 'x', chatType: 'group', chatHistoryKey: 'h' },
        requestStartedAt: Date.now(),
    } as never;
}

function photoMessage(id: number, fileId: string, group?: string): Telegram.Message {
    return {
        message_id: id,
        date: 1000 + id,
        chat: { id: chatId, type: 'supergroup', title: 'g' },
        from: { id: 7, is_bot: false, first_name: 'Gon' },
        media_group_id: group,
        photo: [{ file_id: fileId, file_unique_id: `u${id}`, width: 800, height: 600 }],
    } as unknown as Telegram.Message;
}

// 1) bot 收到相册: 每张图各来一条 update, 入口逐条登记
const album = [1, 2, 3].map((n, i) => photoMessage(100 + i, `FILE_${n}`, groupId));
for (const item of album) {
    recordMediaGroupImages(groupId, [`FILE_${item.photo![0].file_id.split('_')[1]}`], chatId, botId);
}
console.log('缓存里该相册的图片:', JSON.stringify(getMediaGroupImageFileIds(groupId, chatId, botId)));

// 2) 用户引用第 2 张, 打一句"总结一下"
const reply: Telegram.Message = {
    message_id: 200,
    date: 1200,
    chat: { id: chatId, type: 'supergroup', title: 'g' },
    from: { id: 7, is_bot: false, first_name: 'Gon' },
    text: '总结一下',
    reply_to_message: album[1],
} as unknown as Telegram.Message;

const result = await extractUserMessage(reply, ctx());
const content = result.params.content;
const images = Array.isArray(content) ? content.filter((part: any) => part.type === 'image') : [];
console.log('进模型的图片张数:', images.length);
console.log('file_id 列表:', JSON.stringify(images.map((part: any) => part.image_url?.file_id ?? part.image_url)));
console.log('文本片段:', typeof content === 'string' ? content.slice(0, 200) : JSON.stringify(content).slice(0, 300));
