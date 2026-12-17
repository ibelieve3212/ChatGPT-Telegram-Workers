import type { WorkerContext } from '#/config';
import type * as Telegram from 'telegram-bot-api-types';
import type { TelegramBotAPI } from '../api';
import { ENV, FEATURES } from '#/config';
import { inlineCitations } from '#/utils/citation';
import { splitFencedCodeBlocks } from '#/utils/code-block';
import { createTelegramBotAPI } from '../api';
import { deleteTransientMessage } from '../cleanup';
import { MessageContext } from './context';
import { renderMessage, splitMarkdownByParagraphs, splitMarkdownForHtml } from './render';

export class MessageSender {
    api: TelegramBotAPI;
    context: MessageContext;
    // 记录最近一次回复发送的所有消息 id, 供 /clear 命令整组清理(拆分长消息时会发送多条)
    private sentMessageIds: number[] = [];
    private deliveryFailed = false;
    private replyIdSink?: Set<number>;
    // 仅由专用于最终群友回复的发送器注册，分段按实际送达内容分别回写。
    onDelivered?: (message: Telegram.Message) => void;
    // Optional per-sender guard. Recheck after every await before retry, fallback or next chunk.
    canSend?: () => boolean;

    private cancelled(): Response | null {
        if (!this.canSend || this.canSend()) return null;
        this.deliveryFailed = true;
        return new Response(null, { status: 499 });
    }

    // 发送整篇可能拆成多条；不能只凭最后一条成功就把未送达全文写入历史。
    wasDelivered(): boolean { return !this.deliveryFailed; }
    resetDelivery(): void { this.deliveryFailed = false; }
    private async trackDelivery(response: Response): Promise<Response> {
        let ok = false;
        try {
            ok = response.ok && (await response.clone().json()).ok === true;
        } catch { /* 非法响应按未送达处理 */ }
        if (!ok)
            this.deliveryFailed = true;
        return response;
    }

    constructor(token: string, context: MessageContext) {
        this.api = createTelegramBotAPI(token);
        this.context = context;
        this.sendRichText = this.sendRichText.bind(this);
        this.sendPlainText = this.sendPlainText.bind(this);
        this.sendPhoto = this.sendPhoto.bind(this);
    }

    // 获取本次回复已发送的所有消息 id, 并清空缓存
    getSentMessageIds(): number[] {
        const ids = this.sentMessageIds;
        this.sentMessageIds = [];
        return ids;
    }

    // 从响应中提取 message_id 并记录(clone 避免消费原始 body), 自动去重避免多次编辑重复记录
    private async recordSentMessageId(resp: Response): Promise<void> {
        try {
            const json = await resp.clone().json() as Telegram.ResponseWithMessage;
            if (json.ok && json.result?.message_id) {
                const id = json.result.message_id;
                if (resp.ok) this.onDelivered?.(json.result);
                this.replyIdSink?.add(id);
                if (!this.sentMessageIds.includes(id)) {
                    this.sentMessageIds.push(id);
                }
            }
        } catch (e) {
            console.error(e);
        }
    }

    static fromMessage(token: string, message: Telegram.Message): MessageSender {
        return new MessageSender(token, MessageContext.fromMessage(message));
    }

    static forCommand(context: WorkerContext, message: Telegram.Message): MessageSender {
        const sender = MessageSender.fromMessage(context.SHARE_CONTEXT.botToken, message);
        sender.replyIdSink = context.commandReplyIds;
        return sender;
    }

    static fromCallbackQuery(token: string, callbackQuery: Telegram.CallbackQuery): MessageSender {
        return new MessageSender(token, MessageContext.fromCallbackQuery(callbackQuery));
    }

    static fromUpdate(token: string, update: Telegram.Update): MessageSender {
        if (update.callback_query) {
            return MessageSender.fromCallbackQuery(token, update.callback_query);
        }
        if (update.message) {
            return MessageSender.fromMessage(token, update.message);
        }
        throw new Error('Invalid update');
    }

    update(context: MessageContext | Record<string, any>): MessageSender {
        if (!this.context) {
            this.context = context as any;
            return this;
        }
        for (const key in context) {
            (this.context as any)[key] = (context as any)[key];
        }
        return this;
    }

    private async sendMessage(message: string, context: MessageContext, fallbackText?: string): Promise<Response> {
        const doSend = async (text: string, parseMode: Telegram.ParseMode | null) => {
            const cancelled = this.cancelled();
            if (cancelled) return cancelled;
            if (context?.message_id) {
                const params: Telegram.EditMessageTextParams = {
                    chat_id: context.chat_id,
                    message_id: context.message_id,
                    parse_mode: parseMode || undefined,
                    text,
                };
                if (context.disable_web_page_preview) {
                    params.link_preview_options = {
                        is_disabled: true,
                    };
                }
                return this.api.editMessageText(params);
            } else {
                const params: Telegram.SendMessageParams = {
                    chat_id: context.chat_id,
                    ...(context.message_thread_id ? { message_thread_id: context.message_thread_id } : {}),
                    parse_mode: parseMode || undefined,
                    text,
                };
                if (context.reply_to_message_id) {
                    params.reply_parameters = {
                        message_id: context.reply_to_message_id,
                        chat_id: context.chat_id,
                        allow_sending_without_reply: context.allow_sending_without_reply || undefined,
                    };
                }
                if (context.disable_web_page_preview) {
                    params.link_preview_options = {
                        is_disabled: true,
                    };
                }
                return this.api.sendMessage(params);
            }
        };

        const parseMode = context.parse_mode;
        let resp = await doSend(message, parseMode);

        if (resp.status === 429) {
            const body = await resp.clone().json().catch(() => ({})) as any;
            const retryAfter = Number(resp.headers.get('Retry-After') || body.parameters?.retry_after);
            if (retryAfter > 0 && retryAfter <= 10) {
                await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
                resp = await doSend(message, parseMode);
            }
        }

        if (resp.status === 400 && context.message_id) {
            const body = await resp.clone().json().catch(() => ({})) as any;
            if (String(body.description).toLowerCase().includes('message is not modified')) {
                return new Response(JSON.stringify({ ok: true, result: { message_id: context.message_id } }), { headers: { 'content-type': 'application/json' } });
            }
        }

        // HTML 解析失败 (400) 时, 先尝试去掉"整条折叠包裹"重试:
        // 折叠块是 <blockquote expandable> 包住整个回复, 一旦内部出现不允许嵌套的实体
        // (Bot API 规定 pre/code 等不能嵌在其他实体内), 服务端会直接 400。
        // 丢弃折叠比丢弃格式好, 所以先把包裹去掉重试一次。
        if (resp.status === 400 && parseMode) {
            const unwrapped = message.replace(/^<blockquote expandable>([\s\S]*)<\/blockquote>$/, '$1');
            if (unwrapped !== message) {
                console.error('[sendMessage] HTML parse failed with expandable blockquote, retry without wrap');
                resp = await doSend(unwrapped, parseMode);
            }
        }

        // 仍然失败则降级纯文本重发
        // 降级用原始 markdown 文本, 而非转换后的 HTML 标签字符串
        // 常见原因: markdown 不完整导致转换出无效 HTML
        if (resp.status === 400 && parseMode) {
            console.error('[sendMessage] HTML parse failed, retrying as plain text');
            // 优先用 fallbackText (原始 markdown), 没有则用 message (已是渲染后文本)
            resp = await doSend(fallbackText || message, null);
        }
        return resp;
    }

    // 以 Telegram Rich Message 发送(Bot API 10.1+): GFM markdown 由客户端原生渲染。
    // 存在占位消息(context.message_id, 如"正在处理中")时直接 editMessageText 带 rich_message 改写该条,
    // 避免"删占位+新发"造成的位置跳动(流式模式下也会把最后的中间片段换成完整富文本)。
    // 任何失败(旧版 API server/网络异常/参数错误)返回 null, 由调用方降级。
    private async trySendRichMessage(message: string, context: MessageContext): Promise<Response | null> {
        const cancelled = this.cancelled();
        if (cancelled) return cancelled;
        try {
            const richMessage: Telegram.InputRichMessage = { markdown: message };
            if (context.message_id) {
                const editParams: Telegram.EditMessageTextParams = {
                    chat_id: context.chat_id,
                    message_id: context.message_id,
                    rich_message: richMessage,
                };
                return await this.api.editMessageText(editParams);
            }
            const params: Telegram.SendRichMessageParams = {
                chat_id: context.chat_id,
                ...(context.message_thread_id ? { message_thread_id: context.message_thread_id } : {}),
                rich_message: richMessage,
            };
            if (context.reply_to_message_id) {
                params.reply_parameters = {
                    message_id: context.reply_to_message_id,
                    chat_id: context.chat_id,
                    allow_sending_without_reply: context.allow_sending_without_reply || undefined,
                };
            }
            return await this.api.sendRichMessage(params);
        } catch (e) {
            console.error('[sendRichMessage] request error:', e);
            return null;
        }
    }

    // 判断错误是否为 Rich Message 结构/体积超限(BLOCKS_TOO_MANY / TOO_LARGE / TEXT_TOO_LONG 等)。
    // 这类错误可通过拆分成多条 Rich Message 解决; 其他错误(404 方法不存在/参数格式错误)拆分无意义。
    private isRichMessageSizeError(resp: Response | null): boolean {
        if (!resp) {
            return false;
        }
        // 不能消费 body 两次, 用 clone; 同步 peek 不 await text() 以保持该方法纯同步判断
        // 这里仅在 resp 非 null 时粗判 status===400 且 body 含已知超限错误码
        return resp.status === 400;
    }

    // 按段落边界(双换行)拆分 markdown, 每段不超过 maxChars 字符, 返回片段数组。
    // 不会切断代码块中间(代码块用 ``` 围起, 在块边界外拆分); 不保证 block 数不超, 由调用方重试兜底。
    // 拆分成多条 Rich Message 逐条发送(用于一条整发遇到 BLOCKS_TOO_MANY 等超限错误时)。
    // 仅第一条带 reply_parameters(保留群聊回复引用); 每条成功都记录 message_id。
    // 返回最后一条 Response(用于流程衔接), 或 null 表示全部失败。
    private async trySendRichMessageChunked(message: string, context: MessageContext): Promise<Response | null> {
        // 单条 Rich Message 文本上限 32768 字符, 留余量用 28000; block 上限 500, 按字符拆通常远低于此
        const chunks = splitMarkdownByParagraphs(message, 28000);
        if (chunks.length <= 1) {
            // 拆不动(单段就超限), 不再重试, 由调用方降级纯文本
            return null;
        }
        let lastResp: Response | null = null;
        let successCount = 0;
        for (let i = 0; i < chunks.length; i++) {
            try {
                const params: Telegram.SendRichMessageParams = {
                    chat_id: context.chat_id,
                    ...(context.message_thread_id ? { message_thread_id: context.message_thread_id } : {}),
                    rich_message: { markdown: chunks[i] },
                };
                // 仅第一条带回复引用, 后续条不带(避免回复链混乱)
                if (i === 0 && context.reply_to_message_id) {
                    params.reply_parameters = {
                        message_id: context.reply_to_message_id,
                        chat_id: context.chat_id,
                        allow_sending_without_reply: context.allow_sending_without_reply || undefined,
                    };
                }
                const cancelled = this.cancelled();
                if (cancelled) return cancelled;
                const resp = await this.api.sendRichMessage(params);
                if (resp.status === 200) {
                    await this.trackDelivery(resp);
                    await this.recordSentMessageId(resp);
                    lastResp = resp;
                    successCount++;
                } else {
                    // 某条失败: 记录错误, 继续尝试后续条(尽量多发几条富文本)
                    const errBody = await resp.clone().text().catch(() => '');
                    console.error(`[sendRichMessage] chunk ${i + 1}/${chunks.length} failed (${resp.status}): ${errBody.slice(0, 200)}`);
                    this.deliveryFailed = true;
                    lastResp = resp;
                }
            } catch (e) {
                this.deliveryFailed = true;
                console.error(`[sendRichMessage] chunk ${i + 1}/${chunks.length} request error:`, e);
            }
        }
        return successCount > 0 ? lastResp : null;
    }

    // 按 4096 字符上限拆分 markdown, 逐段用 HTML 渲染发送(sendMessage 自带 400→纯文本单段降级)。
    // 第一段如果存在占位 message_id 则 edit 占位, 后续段新发。用于 Rich Message 不可用/失败时的 HTML 兜底。
    // 按"渲染后长度"切分: 先转换再量长度。
    // 直接在 markdown 上调 splitMarkdownByParagraphs(4096) 不行 —— markdown 转 HTML 会膨胀
    // (**a** → <b>a</b>, [2](url) → <a href>...), 转换后可能超过 4096 被服务端拒收。
    private async sendSplitHtmlMessage(message: string, context: MessageContext): Promise<Response> {
        const chatContext = { ...context };
        chatContext.parse_mode = 'HTML' as Telegram.ParseMode;
        const limit = 4096;
        const chunks = splitMarkdownForHtml(message, limit);
        let lastResp: Response | null = null;
        for (let i = 0; i < chunks.length; i++) {
            if (i > 0) {
                // 后续段新发, 不再 edit 占位消息
                chatContext.message_id = null;
            }
            // sendMessage 内部: markdownToHtml 渲染 → 发送 → 400 时用原始 markdown 降级纯文本重发该段
            const resp = await this.trackDelivery(await this.sendMessage(renderMessage(chatContext.parse_mode, chunks[i]), chatContext, chunks[i]));
            if (resp.status === 200) {
                await this.recordSentMessageId(resp);
                lastResp = resp;
            } else {
                // 某段彻底失败(连纯文本都发不出去): 停止后续, 返回已发的最后一条
                console.error(`[sendSplitHtml] chunk ${i + 1}/${chunks.length} failed (${resp.status}), stop`);
                lastResp = resp;
                break;
            }
        }
        if (lastResp === null) {
            throw new Error('Send message failed');
        }
        return lastResp;
    }

    // 最终保底: 拆分纯文本发送(parse_mode=null, 原始 markdown 文本)。
    // 仅在 Rich Message 与 HTML 均失败时使用; 不丢内容但不渲染格式符号。
    private async sendSplitPlainTextMessage(message: string, context: MessageContext): Promise<Response> {
        const chatContext = { ...context };
        chatContext.parse_mode = null;
        const limit = 4096;
        let lastResp: Response | null = null;
        for (let i = 0; i < message.length; i += limit) {
            const msg = message.slice(i, Math.min(i + limit, message.length));
            if (i > 0) {
                chatContext.message_id = null;
            }
            lastResp = await this.trackDelivery(await this.sendMessage(msg, chatContext));
            if (lastResp.status !== 200) {
                break;
            }
            await this.recordSentMessageId(lastResp);
        }
        if (lastResp === null) {
            throw new Error('Send message failed');
        }
        return lastResp;
    }

    private async sendLongMessage(message: string, context: MessageContext): Promise<Response> {
        // 出处内联化(按原始 markdown 整篇处理, 必须在拆分前做:
        // 角标在正文、清单在末尾, 拆成多条后每个分片单独处理会匹配不上)
        message = inlineCitations(message);
        // 代码块单独发一条: <pre> 不能嵌在折叠引用块内, 有代码块就整条没法折。
        // 拆开后正文能正常折叠, 代码块以独立消息回复在上面(保持等宽/复制按钮)。
        // 限定: 仅 HTML/富文本降级路径需要(pre 才会阻断折叠);
        // 纯文本流式帧不拆(否则每帧变两条), Rich Message 也不拆(区块本来就是平级的)。
        const willUseRich = FEATURES.richMessageMode;
        if (FEATURES.splitCodeBlock && !willUseRich && context.parse_mode) {
            const { prose, code, hasCode } = splitFencedCodeBlocks(message);
            if (hasCode && prose) {
                const resp = await this.sendLongMessageCore(prose, context);
                if (resp.ok && !this.deliveryFailed)
                    await this.sendFollowUpMessage(code, resp, context);
                return resp;
            }
            if (hasCode) {
                // 整条都是代码, 没有正文可折: 直接发代码
                message = code;
            }
        }
        return this.sendLongMessageCore(message, context);
    }

    // 把代码块作为独立消息发出, reply 挂到上一条(第一条正文)上。
    // 失败不影响主回复: 已经发出去的内容不回滚。
    private async sendFollowUpMessage(code: string, firstResp: Response, context: MessageContext): Promise<void> {
        try {
            const json = await firstResp.clone().json() as Telegram.ResponseWithMessage;
            const replyTo = json?.result?.message_id;
            if (!replyTo) {
                this.deliveryFailed = true;
                console.error('[sendFollowUpMessage] no message_id from previous response, skip code message');
                return;
            }
            // 新发一条(不能 edit 占位), 并 reply 到正文那条
            const codeContext = {
                ...context,
                message_id: null,
                reply_to_message_id: replyTo,
                allow_sending_without_reply: true,
            };
            await this.sendLongMessageCore(code, codeContext);
        } catch (e) {
            this.deliveryFailed = true;
            console.error('[sendFollowUpMessage] failed to send code message:', e);
        }
    }

    private async sendLongMessageCore(message: string, context: MessageContext): Promise<Response> {
        const chatContext = { ...context };
        const limit = 4096;
        // === 第一层: 富文本(Rich Message)优先, 所有消息不论字符多少 ===
        // 正式回复与提示类消息(sendPlainText)一律先尝试 Rich Message: 一条整发不拆分,
        // GFM markdown 由客户端原生渲染(表格/标题/代码块等), 不再依赖 markdownToHtml 转换。
        // 降级链: 富文本 → HTML 转换的 markdown(拆分) → 纯文本保底。
        if (FEATURES.richMessageMode) {
            let richResp = await this.trySendRichMessage(message, chatContext);
            if (richResp?.status === 499) return richResp;
            if (richResp && richResp.status !== 200 && chatContext.message_id) {
                // 部分 API server 不支持把已有消息编辑为富文本: 回退为"新发富文本 + 删除占位"
                const errBody = await richResp.clone().text().catch(() => '');
                console.error(`[sendLongMessage] Rich edit failed (${richResp.status}): ${errBody.slice(0, 200)}, retry as new rich message`);
                richResp = await this.trySendRichMessage(message, { ...chatContext, message_id: null });
                if (richResp && richResp.status === 200) {
                    await this.deletePlaceholderIfExists(chatContext);
                    await this.recordSentMessageId(richResp);
                    return this.trackDelivery(richResp);
                }
            }
            if (richResp && richResp.status === 200) {
                // 占位消息已被 edit 成富文本(同一 message_id), 无需删除
                await this.recordSentMessageId(richResp);
                return this.trackDelivery(richResp);
            }
            // 仅超长消息才可能因体积/结构超限失败, 短消息 400 直接降级(拆分无意义)
            if (richResp && this.isRichMessageSizeError(richResp) && message.length > limit) {
                // 超限(400): 拆分成多条 Rich Message(BLOCKS_TOO_MANY / TEXT_TOO_LONG 等)
                const errBody = await richResp.clone().text().catch(() => '');
                console.error(`[sendLongMessage] Rich one-piece failed (${richResp.status}): ${errBody.slice(0, 200)}, trying chunked Rich`);
                const chunkedResp = await this.trySendRichMessageChunked(message, chatContext);
                if (chunkedResp) {
                    if (chunkedResp.status === 499) return chunkedResp;
                    await this.deletePlaceholderIfExists(chatContext);
                    return chunkedResp;
                }
                console.error('[sendLongMessage] Rich chunked also failed, fallback to HTML split');
            } else if (richResp) {
                const errBody = await richResp.clone().text().catch(() => '');
                console.error(`[sendLongMessage] Rich failed (${richResp.status}): ${errBody.slice(0, 200)}, fallback to HTML/plain`);
            }
        }
        // 短消息(≤4096): 走 sendMessage。parse_mode 由 sendRichText/sendPlainText 传入。
        // sendMessage 内部会渲染(HTML/markdownToHtml) 并在 400 时用原始 markdown 降级纯文本重发。
        // 走到这里说明: Rich 不可用(RICH_MESSAGE_MODE=false / 自定义渲染)或 Rich 被服务端拒绝。
        if (message.length <= limit) {
            const resp = await this.trackDelivery(await this.sendMessage(renderMessage(context.parse_mode, message), chatContext, message));
            if (resp.status === 200)
                await this.recordSentMessageId(resp);
            // 单条的解析降级/429 重试已在 sendMessage 处理。403/429 等不能拆分重发放大副作用。
            return resp;
        }
        // === 超长消息降级链 ===
        // HTML 拆分 → 纯文本保底
        // 占位消息(chatContext.message_id)处理: 富文本走 edit 复用占位; 拆分/HTML/纯文本第一段 edit 占位。
        // 第三层(或 RICH_MESSAGE_MODE=false 的第一层): HTML 拆分渲染
        // 仅当 parse_mode 本身是 HTML 时才走 HTML 拆分; 若上游已明确要纯文本则跳过 HTML 直接纯文本保底。
        if (chatContext.parse_mode) {
            try {
                const htmlResp = await this.sendSplitHtmlMessage(message, chatContext);
                return htmlResp;
            } catch (e) {
                // 某段已发送后不能从全文开头重发，避免半成功重试产生重复正文。
                this.deliveryFailed = true;
                throw e;
            }
        }
        // 第四层: 纯文本保底(不丢内容, 不渲染格式)
        return await this.sendSplitPlainTextMessage(message, chatContext);
    }

    // Rich Message 成功后删除占位 '...' 消息(若存在), 避免遗留占位条。
    private async deletePlaceholderIfExists(chatContext: MessageContext): Promise<void> {
        if (chatContext.message_id) {
            await deleteTransientMessage(this.api, chatContext.chat_id, chatContext.message_id);
        }
    }

    // 流式中间态始终只编辑一条预览，超过上限只截预览；最终正文仍完整拆条发送。
    async sendStreamPreview(message: string): Promise<Response> {
        const text = message.length > 4096 ? `${message.slice(0, 4080)}\n…（生成中）` : message;
        const response = await this.sendMessage(text, { ...this.context, parse_mode: null });
        if (response.ok)
            await this.recordSentMessageId(response);
        return response;
    }

    async sendRawMessage(message: Telegram.SendMessageParams): Promise<Response> {
        const response = await this.api.sendMessage(this.applyLinkPreview({
            ...message,
            message_thread_id: message.message_thread_id ?? this.context.message_thread_id,
        }));
        await this.recordSentMessageId(response);
        return response;
    }

    async editRawMessage(message: Telegram.EditMessageTextParams): Promise<Response> {
        const response = await this.api.editMessageText(this.applyLinkPreview(message));
        await this.recordSentMessageId(response);
        return response;
    }

    /**
     * 链接预览全局统一: ENABLE_LINK_PREVIEW=false(默认)时给所有消息补上 is_disabled。
     * 走 sendRawMessage 的调用方没有 context, 只能在这里补; 已显式指定过的尊重调用方。
     */
    private applyLinkPreview<T extends { link_preview_options?: Telegram.LinkPreviewOptions }>(params: T): T {
        if (FEATURES.enableLinkPreview || params.link_preview_options) {
            return params;
        }
        return { ...params, link_preview_options: { is_disabled: true } };
    }

    sendRichText(message: string, parseMode: Telegram.ParseMode | null = (ENV.DEFAULT_PARSE_MODE as Telegram.ParseMode)): Promise<Response> {
        if (!this.context) {
            throw new Error('Message context not set');
        }
        return this.sendLongMessage(message, {
            ...this.context,
            parse_mode: parseMode,
        });
    }

    sendPlainText(message: string): Promise<Response> {
        if (!this.context) {
            throw new Error('Message context not set');
        }
        return this.sendLongMessage(message, {
            ...this.context,
            parse_mode: null,
        });
    }

    // 发图片。带说明时 options.caption 走 HTML 解析(调用方负责转义),
    // hasSpoiler 让客户端先把图糊住、点一下才显示(剧透保护)。
    async sendPhoto(photo: string | Blob, options: { caption?: string; parseMode?: Telegram.ParseMode; hasSpoiler?: boolean } = {}): Promise<Response> {
        if (!this.context) {
            throw new Error('Message context not set');
        }
        const params: Telegram.SendPhotoParams = {
            chat_id: this.context.chat_id,
            ...(this.context.message_thread_id ? { message_thread_id: this.context.message_thread_id } : {}),
            photo,
        };
        if (options.caption) {
            params.caption = options.caption;
            params.parse_mode = options.parseMode ?? undefined;
        }
        if (options.hasSpoiler) {
            params.has_spoiler = true;
        }
        if (this.context.reply_to_message_id) {
            params.reply_parameters = {
                message_id: this.context.reply_to_message_id,
                chat_id: this.context.chat_id,
                allow_sending_without_reply: this.context.allow_sending_without_reply || undefined,
            };
        }
        const response = await this.api.sendPhoto(params);
        await this.recordSentMessageId(response);
        return response;
    }
}
