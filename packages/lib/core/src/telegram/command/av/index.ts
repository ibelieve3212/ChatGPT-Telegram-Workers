import type { WorkerContext } from '#/config';
// /av —— 今天冲哪个。数据来自 javranking.cc 的公开索引(每条命令现拉)。
//
// 用法:
//   /av                 默认推荐(站点「今天冲哪个」精选池)
//   /av 2026            指定发行年份
//   /av 无码 2024       有码 / 无码 / FC2 + 年份
//   /av 中出            按题材筛(站点 262 个分类, 支持 Creampie 这类别名)
//   /av 无码 2025 巨乳   可叠加
//   /av MIAB-009        番号 / 演员名直查
//   回复含番号的消息 + /av  直接查被回复的番号(手选引文优先)
//   /av 换一个           重抽
//   /av 帮助            查看帮助
//
// 权限不单独判断: 命令走的是统一中间件链(WhiteListFilter), env 里允许谁用, 谁就能用。
// 唯一不在线的数据是 ed2k 索引(AV_LTX_FILE 指向的 JSON, 由 scripts/ltx-pull.mjs 手动更新),
// 其余全部实时拉取。
import type * as Telegram from 'telegram-bot-api-types';
import type { CommandHandler } from '../types';
import type { AvDetail, AvLibrary, AvVideo } from './types';
import { ENV } from '#/config';
import { MessageSender } from '../../sender';
import { attachLtx, coverCandidates, MAX_CAPTION, renderCard } from './card';
import { CloudflareBlockedError, fetchDetail, fetchSynopsis, fillLuckyPool, loadLibrary } from './data';
import { ltxLinks } from './ltx-store';
import { chooseVideo, extractAvCode, findVideos, isHelpWord, LookupError, MAX_LOOKUP_HITS, normCode, parseArgs, SCOPE_LABEL } from './pick';

// 每个会话上次推的是哪部, 「换一个」时避开它
const LAST_PICK = new Map<number, number>();

// 剧透封面要先下载再上传, 不能只把 URL 丢给 Telegram:
// Bot API 对「服务器自己抓 URL」的媒体有忽略 has_spoiler 的情况(首次未缓存时尤其明显),
// 上传字节则一定带 spoiler。下载失败仍然回退 URL, 卡片不能因此丢。
const MAX_COVER_BYTES = 10 * 1024 * 1024;
const COVER_FETCH_TIMEOUT_MS = 10_000;

const HELP_TEXT = `🎬 <b>今天冲哪个</b>

不带后缀就是默认推荐(同一天同一条件结果稳定, 跨天自动换):

<code>/av 2026</code> —— 指定年份
<code>/av 无码 2024</code> —— 有码 / 无码 / FC2 + 年份
<code>/av 中出</code> —— 按题材筛(262 个分类, 支持 Creampie 这类别名)
<code>/av 无码 2025 巨乳</code> —— 可叠加
<code>/av MIAB-009</code> —— 番号 / 演员名直查
<code>回复含番号的消息再发 /av 或 .av</code> —— 直接查那条番号
<code>/av 换一个</code> —— 重抽

条件太窄时(比如无码 + 年份 + 冷门题材)会自动放宽, 并在卡片上标出放宽了哪一项。

数据来源: javranking.cc(战力分 / 榜单战绩 / 题材标签均为站点原始字段)`;

export class AvCommandHandler implements CommandHandler {
    command = '/av';
    scopes = ['all_private_chats', 'all_group_chats'];
    // 要联网抓榜单, 慢; 用默认"正在处理中"文案
    pending = {};

    handle = async (message: Telegram.Message, subcommand: string, context: WorkerContext): Promise<Response> => {
        const sender = MessageSender.forCommand(context, message);
        const parts = subcommand.trim().split(/\s+/).filter(Boolean);

        if (parts.some(part => isHelpWord(part))) {
            return this.sendText(sender, message, HELP_TEXT);
        }

        // 无参数时, 如果这条 /av 是对一条含番号的消息的回复, 直接查那条番号。
        // 手选引文优先于整条被回复消息; 引文里没有番号再回退到原消息正文/图片说明。
        if (parts.length === 0) {
            const repliedCode = extractAvCode(message.quote?.text)
                ?? extractAvCode(message.reply_to_message?.text)
                ?? extractAvCode(message.reply_to_message?.caption);
            if (repliedCode) {
                parts.push(repliedCode);
            }
        }

        let library: AvLibrary;
        try {
            library = await fillLuckyPool(await loadLibrary());
        } catch (e) {
            if (e instanceof CloudflareBlockedError) {
                return this.sendText(
                    sender,
                    message,
                    '🚧 数据源被 Cloudflare 拦了（数据每次现拉，没有本地快照可用）。\n等一会儿再试，或换个网络环境。',
                );
            }
            console.error('[av] 索引加载失败:', e);
            return this.sendText(sender, message, '📛 片库索引拉取失败，稍后再试。');
        }

        const args = parseArgs(parts, library);
        let video: AvVideo;
        let note: string | null = null;

        if (args.unknown.length > 0) {
            // 没认出来的词先当番号 / 演员名直查
            const hits = findVideos(library, args.unknown[0]);
            // 命中数被上限截断时不能谎报精确值(真实可能远多于 300)
            const hitLabel = hits.length >= MAX_LOOKUP_HITS ? `${MAX_LOOKUP_HITS}+ 部` : `${hits.length} 部`;
            if (hits.length === 0) {
                // 这个词已经按番号/演员名直查过了, 查不到就是"没找到",
                // 不能说"没看懂": 像 FC2-4474892 这种标准番号格式用户一看就明白, 只是片库里没有
                return this.sendText(sender, message, `🔍 没找到：${args.unknown.join('、')}\n番号 / 演员名都没匹配上，试试 /av 帮助`);
            }
            // 带关键词也能「换一个」: 命中多部时按战力序轮转, 避开这个会话上次推的那部;
            // 只有一部时如实说明换不了, 不要静默重复同一张卡。
            const chatId = message.chat.id;
            const avoid = args.reroll ? LAST_PICK.get(chatId) ?? null : null;
            if (avoid !== null && hits.length > 1) {
                const at = hits.findIndex(item => item.videoId === avoid);
                video = hits[(at + 1 + hits.length) % hits.length];
            } else {
                video = hits[0];
            }
            if (hits.length > 1) {
                const position = hits.findIndex(item => item.videoId === video.videoId) + 1;
                note = args.reroll
                    ? `「${args.unknown[0]}」匹配到 ${hitLabel}，这是第 ${position} 部（按战力排序），再发「换一个」继续换`
                    : `「${args.unknown[0]}」匹配到 ${hitLabel}，给了战力最高的一部，想换就加「换一个」`;
            } else if (args.reroll) {
                note = `「${args.unknown[0]}」只有 1 部匹配，换不了别的了`;
            } else if (args.scope && video.scope && args.scope !== video.scope) {
                // 番号是精确的, 不能因为附带条件就换成别的片; 但条件被忽略要说清楚
                note = `${video.code} 是${SCOPE_LABEL[video.scope] ?? video.scope}作品，已忽略「${SCOPE_LABEL[args.scope] ?? args.scope}」条件`;
            } else if (args.year && video.year && args.year !== video.year) {
                note = `${video.code} 是 ${video.year} 年的作品，已忽略「${args.year}」条件`;
            }
        } else {
            const chatId = message.chat.id;
            const avoid = args.reroll ? LAST_PICK.get(chatId) ?? null : null;
            try {
                const result = chooseVideo(library, args, {
                    avoid,
                    useLuckyPool: ENV.AV_USE_LUCKY_POOL,
                    minScore: ENV.AV_MIN_SCORE,
                });
                video = result.video;
                note = result.note;
            } catch (e) {
                if (e instanceof LookupError) {
                    return this.sendText(sender, message, '🙈 没找到符合条件的影片，换个年份或题材试试。');
                }
                throw e;
            }
        }

        LAST_PICK.set(message.chat.id, video.videoId);

        const detail = await fetchDetail(video.videoId);
        // 剧情是锦上添花: 被 Cloudflare 拦 / 404 / 超时都只当「没有剧情」, 绝不能把整张卡片带下水。
        // (fetchSynopsis 内部已经兜底返回 null, 这里再包一层防以后改动回退)
        let synopsis: string | null = null;
        if (ENV.AV_SYNOPSIS && video.code) {
            try {
                synopsis = await fetchSynopsis(video.code);
            } catch (e) {
                console.error(`[av] ${video.code} 剧情获取异常, 按无剧情发送:`, e);
            }
        }
        const card = renderCard(video, detail, library.durations, {
            maxTags: ENV.AV_MAX_TAGS,
            maxActors: ENV.AV_MAX_ACTORS,
            synopsis,
        }, note);
        const { text, extra } = attachLtx(card, ltxLinks(normCode(video.code)));

        let resp = await this.sendCard(sender, message, video, detail, text);
        if (extra) {
            resp = await this.deliverText(sender, message, extra);
        }
        if (ENV.AV_DELETE_COMMAND) {
            await sender.api.deleteMessage({ chat_id: message.chat.id, message_id: message.message_id }).catch(() => null);
        }
        return resp;
    };

    private async sendCard(
        sender: MessageSender,
        message: Telegram.Message,
        video: AvVideo,
        detail: AvDetail,
        text: string,
    ): Promise<Response> {
        const tooLong = text.length > MAX_CAPTION;
        const spoiler = ENV.AV_SPOILER;
        for (const url of coverCandidates(video, detail)) {
            // 开剧透时先下载字节自己上传; 下载失败退回 URL。
            // 两次尝试共用同一份 caption/parse_mode, 免得上传被拒时把说明丢了。
            const photos: Array<string | Blob> = [];
            if (spoiler) {
                const blob = await this.fetchCover(url);
                if (blob) {
                    photos.push(blob);
                }
            }
            photos.push(url);

            for (const photo of photos) {
                let resp: Response;
                try {
                    resp = await sender.sendPhoto(photo, {
                        // 超过说明上限(1024)时先发图不带说明, 卡片另发一条, 避免截断丢链接
                        caption: tooLong ? undefined : text,
                        parseMode: 'HTML',
                        hasSpoiler: spoiler,
                    });
                } catch (e) {
                    // 网络层失败(15s 超时/连接被断)会直接抛, 不能让它打断后面的兜底
                    console.error(`[av] 封面请求异常, 换下一张: ${url}`, e);
                    continue;
                }
                if (resp.ok) {
                    return tooLong ? this.deliverText(sender, message, text) : resp;
                }
                // 上传被拒(格式/大小)或这张封面发不出去(404 / Telegram 抓不到), 换下一种方式或下一张
                console.error(`[av] 封面发不出去(${resp.status}), 换下一张: ${url}`, await bodySnippet(resp));
            }
        }
        // 封面全挂: 发纯文本卡片
        return this.deliverText(sender, message, text);
    }

    /**
     * 下载封面字节用于上传。
     * 只接受 image/* 且不超过 10MB(Bot API 上传上限); 任何异常都返回 null, 由调用方回退 URL。
     */
    private async fetchCover(url: string): Promise<Blob | null> {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), COVER_FETCH_TIMEOUT_MS);
        try {
            const resp = await fetch(url, { signal: controller.signal });
            if (!resp.ok) {
                console.error(`[av] 封面下载失败(${resp.status}), 回退 URL: ${url}`);
                return null;
            }
            const blob = await resp.blob();
            const type = blob.type || resp.headers.get('content-type') || '';
            if (blob.size === 0 || blob.size > MAX_COVER_BYTES || (type && !type.startsWith('image/'))) {
                console.error(`[av] 封面不是可用图片(${type || 'unknown'}, ${blob.size}B), 回退 URL: ${url}`);
                return null;
            }
            return blob;
        } catch (e) {
            console.error(`[av] 封面下载异常, 回退 URL: ${url}`, e);
            return null;
        } finally {
            clearTimeout(timer);
        }
    }

    /**
     * 发 HTML 卡片, 失败就退到无格式纯文本。
     * 之前这里失败是静默返回坏 Response —— 用户侧只看到「什么都没发」, 日志里一条线索都没有。
     * 两步都包住网络层异常: sendPhoto 靠 fetch, 连接被断/超时是直接抛而不是返回 4xx。
     */
    private async deliverText(sender: MessageSender, message: Telegram.Message, text: string): Promise<Response> {
        const resp = await this.trySend(() => this.sendText(sender, message, text), 'HTML');
        if (resp?.ok) {
            return resp;
        }
        if (resp) {
            console.error(`[av] 卡片(HTML)发送失败(${resp.status}), 退到纯文本:`, await bodySnippet(resp));
        }
        const plain = await this.trySend(() => this.sendPlain(sender, message, stripTags(text)), '纯文本');
        if (plain?.ok) {
            return plain;
        }
        if (plain) {
            console.error(`[av] 卡片(纯文本)仍然失败(${plain.status}):`, await bodySnippet(plain));
        }
        // 全挂也要给调用方一个 Response, 别把异常带出去
        return new Response(JSON.stringify({ ok: false, description: 'card not delivered' }), { status: 502 });
    }

    /** 包一层网络异常, 返回 null 表示请求根本没到 Telegram。 */
    private async trySend(run: () => Promise<Response>, label: string): Promise<Response | null> {
        try {
            return await run();
        } catch (e) {
            console.error(`[av] 卡片(${label})请求异常:`, e);
            return null;
        }
    }

    private sendText(sender: MessageSender, message: Telegram.Message, text: string): Promise<Response> {
        return sender.sendRawMessage({
            chat_id: message.chat.id,
            message_thread_id: message.message_thread_id,
            text,
            parse_mode: 'HTML',
        });
    }

    /** 纯文本重发: 不带 parse_mode, 标签已经剥掉, 用来兜 Telegram 的 HTML 解析失败。 */
    private sendPlain(sender: MessageSender, message: Telegram.Message, text: string): Promise<Response> {
        return sender.sendRawMessage({
            chat_id: message.chat.id,
            message_thread_id: message.message_thread_id,
            text,
        });
    }
}

/** 失败时把 Telegram 的返回体截一段出来, 日志里能直接看到原因。 */
async function bodySnippet(resp: Response, limit = 200): Promise<string> {
    try {
        const body = await resp.clone().text();
        return body.replace(/\s+/g, ' ').trim().slice(0, limit);
    } catch {
        return '';
    }
}

/** 去掉 HTML 标签并还原基础实体, 给不带 parse_mode 的纯文本兜底用。 */
export function stripTags(text: string): string {
    return text
        .replace(/<[^>]+>/g, '')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, String.fromCharCode(39))
        .replace(/&amp;/g, '&');
}

// .av: /av 的点号别名, 功能完全一致(和 .生图 对应 /img 同样的处理)。
// scopes=[] 不注册到 Telegram 菜单: BotCommand 名字只允许 ^[a-z0-9_]{1,32}$, 点号会被服务端拒掉。
// 仍会进入 knownCommands(), 所以群聊里不 @bot 也能触发。
// LAST_PICK 是模块级的, 两个命令共享「上一次推的是哪部」, 换一个不会撞车。
export class DotAvCommandHandler implements CommandHandler {
    command = '.av';
    scopes = [];
    pending = {};
    handle = new AvCommandHandler().handle;
}
