// 探针: 相册缓存未命中时, 引用其中一张图到底给了模型什么。
// 两种真实场景: (a) 相册由另一个 bot 发, 我们从未收到 update; (b) 缓存过期。
import type * as Telegram from 'telegram-bot-api-types';
import { extractUserMessage } from '../src/telegram/chat';
import { clearMediaGroupCachesForTest, recordMediaGroupImages } from '../src/telegram/chat/media-group';

globalThis.fetch = (async (input: RequestInfo | URL) => {
    const fileId = /file_id=([^&]+)/.exec(String(input))?.[1] ?? 'unknown';
    return new Response(JSON.stringify({ ok: true, result: { file_path: `photos/${fileId}.jpg` } }), {
        headers: { 'content-type': 'application/json' },
    });
}) as typeof fetch;

const botId = 42;
const chatId = -1001;

function ctx() {
    return {
        USER_CONFIG: {},
        SHARE_CONTEXT: { botToken: '42:token', botId, chatId: 'x', chatType: 'group', chatHistoryKey: 'h' },
        requestStartedAt: Date.now(),
    } as never;
}

function photo(id: number, fileId: string, group?: string): Telegram.Message {
    return {
        message_id: id,
        date: 1000 + id,
        chat: { id: chatId, type: 'supergroup', title: 'g' },
        from: { id: 7, is_bot: false, first_name: 'Gon' },
        media_group_id: group,
        photo: [{ file_id: fileId, file_unique_id: `u${id}`, width: 800, height: 600 }],
    } as unknown as Telegram.Message;
}

function replyTo(target: Telegram.Message): Telegram.Message {
    return {
        message_id: 900,
        date: 2000,
        chat: { id: chatId, type: 'supergroup', title: 'g' },
        from: { id: 7, is_bot: false, first_name: 'Gon' },
        text: '小助手 总结一下',
        reply_to_message: target,
    } as unknown as Telegram.Message;
}

function report(name: string, params: any) {
    const content = params.content;
    const images = Array.isArray(content) ? content.filter((p: any) => p.type === 'image') : [];
    const text = typeof content === 'string' ? content : content.filter((p: any) => p.type === 'text').map((p: any) => p.text).join(' ');
    console.log(`\n[${name}] 图片=${images.length}`);
    console.log(`  文本: ${text.slice(0, 160).replace(/\n/g, ' ')}`);
    console.log(`  是否告知模型「只拿到一张」: ${/相册|只收到|一张/.test(text) ? '是' : '否'}`);
}

// (a) 另一个 bot 发的相册: 我们从未收到 update, 缓存空
clearMediaGroupCachesForTest();
report('A 相册来自其他 bot, 缓存空', (await extractUserMessage(replyTo(photo(500, 'bot_album_2', 'OTHER_BOT_ALBUM')), ctx())).params);

// (b) 我们收到过相册, 引用时缓存还在
clearMediaGroupCachesForTest();
recordMediaGroupImages('OUR_ALBUM', ['our_1', 'our_2', 'our_3'], chatId, botId);
report('B 缓存命中整组', (await extractUserMessage(replyTo(photo(600, 'our_2', 'OUR_ALBUM')), ctx())).params);

// (c) 只收到相册里一张(其余没投递/过期)
clearMediaGroupCachesForTest();
recordMediaGroupImages('PARTIAL', ['partial_1'], chatId, botId);
report('C 只收到整组中的一张', (await extractUserMessage(replyTo(photo(700, 'partial_1', 'PARTIAL')), ctx())).params);
