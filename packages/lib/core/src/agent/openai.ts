import type { AgentUserConfig } from '#/config';
import type {
    AgentEnable,
    AgentModel,
    AgentModelList,
    ChatAgent,
    ChatAgentRequest,
    ChatAgentResponse,
    ChatStreamTextHandler,
    ImageAgent,
    ImageAgentRequest,
    ImageRequestMode,
    LLMChatParams,
} from './types';
import { ImageSupportFormat, loadOpenAIModelList, renderOpenAIMessages } from '#/agent/openai_compatibility';
import { debugLog } from '#/utils/debug';
import {
    getChatCompletionDeadlineMs,
    getImageGenerationTimeoutMs,
    getStreamIdleTimeoutMs,
    getTextFirstContentTimeoutMs,
    requestChatCompletions,
} from './request';
import { bearerHeader, convertStringToResponseMessages, getAgentUserConfigFieldName } from './utils';

function openAIApiKey(context: AgentUserConfig): string {
    const length = context.OPENAI_API_KEY.length;
    return context.OPENAI_API_KEY[Math.floor(Math.random() * length)];
}

/**
 * 判断渲染后的消息数组是否携带图片内容。
 */
function messagesHasImage(renderedMessages: any[]): boolean {
    return renderedMessages.some(m => Array.isArray(m.content) && m.content.some((c: any) => c.type === 'image_url' || c.type === 'image_base64'));
}

// 按 base64 首字符探测图片 MIME 类型 (与 utils/image 的格式判断法一致)
function detectImageMime(base64: string): string {
    switch (base64.charAt(0)) {
        case '/': return 'image/jpeg';
        case 'i': return 'image/png';
        case 'U': return 'image/webp';
        default: return 'image/jpeg';
    }
}

/**
 * 从 images API(generations/edits) 响应中提取生图结果, 兼容两类渠道返回格式:
 * - b64_json (gpt-image-1/2 及免费中转渠道) → 解码为 Blob, multipart 上传 Telegram
 * - url (官方 DALL-E 3 格式) → 原样返回 string, Telegram 按 URL 直拉
 * 注: data URI 不是 Telegram 可用的 url, 若渠道返回 data URI 会落到报错分支诚实报错
 */
function imageResultFromResponse(resp: any): string | Blob {
    const item = resp?.data?.at(0);
    if (typeof item?.b64_json === 'string' && item.b64_json.length > 0) {
        const binary = atob(item.b64_json);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return new Blob([bytes], { type: detectImageMime(item.b64_json) });
    }
    if (typeof item?.url === 'string' && item.url.length > 0 && !item.url.startsWith('data:')) {
        return item.url;
    }
    throw new Error('Image API returned neither b64_json nor a usable url');
}

export class OpenAI implements ChatAgent {
    readonly name = 'openai';
    readonly modelKey = getAgentUserConfigFieldName('OPENAI_CHAT_MODEL');

    readonly enable: AgentEnable = ctx => ctx.OPENAI_API_KEY.length > 0;
    readonly model: AgentModel = ctx => ctx.OPENAI_CHAT_MODEL;
    readonly modelList: AgentModelList = ctx => loadOpenAIModelList(ctx.OPENAI_CHAT_MODELS_LIST, ctx.OPENAI_API_BASE, bearerHeader(openAIApiKey(ctx)));

    readonly request: ChatAgentRequest = async (params: LLMChatParams, context: AgentUserConfig, onStream: ChatStreamTextHandler | null): Promise<ChatAgentResponse> => {
        const { prompt, messages } = params;
        const deadlineMs = params.deadlineMs || getChatCompletionDeadlineMs();
        if (deadlineMs <= Date.now()) {
            throw new Error('LLM request exceeded the synchronous webhook deadline');
        }
        const url = `${context.OPENAI_API_BASE}/chat/completions`;
        const header = bearerHeader(openAIApiKey(context));
        debugLog('[diag] OpenAI 消息渲染开始:', {
            messageCount: messages.length,
        });
        const renderedMessages = await renderOpenAIMessages(prompt, messages, [ImageSupportFormat.URL, ImageSupportFormat.BASE64], params.onImageRender, params.currentMessageCount);
        const hasImage = messagesHasImage(renderedMessages);
        if (deadlineMs <= Date.now()) {
            throw new Error('LLM request exceeded the synchronous webhook deadline');
        }
        const imageMode: ImageRequestMode = hasImage ? (params.imageMode || 'image') : 'none';
        // 激进版: 不再区分图片/文字首字超时, 统一 CHAT_FIRST_TOKEN_TIMEOUT
        const firstContentTimeoutMs = getTextFirstContentTimeoutMs();
        debugLog('[diag] OpenAI 请求准备:', {
            imageMode,
            firstContentTimeoutMs,
            remainingBudgetMs: Math.max(0, deadlineMs - Date.now()),
        });
        const body = {
            ...(context.OPENAI_API_EXTRA_PARAMS || {}),
            model: context.OPENAI_CHAT_MODEL,
            ...(params.nativeDraw ? {
                tools: [{ type: 'function', function: { name: 'draw', description: '按明确要求画图；编辑时必须引用可见图片消息ID', parameters: {
                    type: 'object', required: ['prompt'], additionalProperties: false,
                    properties: { prompt: { type: 'string' }, refs: { type: 'array', minItems: 1, maxItems: 4, items: { type: 'integer', minimum: 1 } } },
                } } }],
                parallel_tool_calls: false,
            } : {}),
            stream: onStream != null,
            messages: renderedMessages,
        };
        const requestOptions = {
            deadlineMs,
            firstContentTimeoutMs,
            idleTimeoutMs: getStreamIdleTimeoutMs(),
            retry: params.retry ?? !hasImage,
        };
        const options = params.nativeDraw || params.onUsage ? {
            fullContentExtractor(data: any): string {
                const tokens = data.usage?.total_tokens;
                if (Number.isSafeInteger(tokens) && tokens > 0) params.onUsage?.(tokens);
                const choice = data.choices?.[0];
                const content = choice?.message?.content || '';
                if (!params.nativeDraw || choice?.finish_reason !== 'tool_calls') return content;
                const calls = choice.message?.tool_calls;
                if (calls?.length !== 1 || calls[0].function?.name !== 'draw') return '[SKIP]';
                const { prompt, refs } = JSON.parse(calls[0].function.arguments);
                if (typeof prompt !== 'string' || (refs !== undefined && (!Array.isArray(refs) || !refs.every(Number.isSafeInteger)))) return '[SKIP]';
                const attr = refs ? ` refs="${refs.join(',')}"` : '';
                return `${content ? `${content}\n` : ''}<draw${attr}>${prompt}</draw>`;
            },
            finishReasonExtractor(data: any) {
                const reason = data.choices?.[0]?.finish_reason;
                return params.nativeDraw && reason === 'tool_calls' ? 'stop' : reason;
            },
        } : null;
        const text = await requestChatCompletions(url, header, body, onStream, options, requestOptions);
        return convertStringToResponseMessages(text);
    };
}

export class Dalle implements ImageAgent {
    readonly name = 'openai';
    readonly modelKey = getAgentUserConfigFieldName('IMAGE_MODEL');

    readonly enable: AgentEnable = ctx => !!ctx.IMAGE_API_BASE && !!ctx.IMAGE_API_KEY;
    readonly model: AgentModel = ctx => ctx.IMAGE_MODEL;
    readonly modelList: AgentModelList = ctx => loadOpenAIModelList(ctx.IMAGE_MODELS_LIST, ctx.IMAGE_API_BASE!, bearerHeader(ctx.IMAGE_API_KEY!));

    readonly request: ImageAgentRequest = async (prompt: string, context: AgentUserConfig, inputImage?: Blob | Blob[], onSubmit?: () => void): Promise<string | Blob> => {
        const baseUrl = context.IMAGE_API_BASE!.replace(/\/+$/, '');
        const header = bearerHeader(context.IMAGE_API_KEY!);
        let url: string;
        let body: BodyInit;
        const inputImages = inputImage ? (Array.isArray(inputImage) ? inputImage : [inputImage]).filter(Boolean) : [];
        if (inputImages.length > 0) {
            // 图生图/二次编辑: 走 /images/edits, multipart 上传底图 + 修改指令。
            // FormData 会自动带 multipart boundary, 必须去掉 bearerHeader 里的 JSON Content-Type,
            // 否则服务端按 JSON 解析直接 400。
            // 单图用 image(兼容只认这个字段的渠道), 多图用 image[](OpenAI 兼容接口的多图字段)。
            url = `${baseUrl}/images/edits`;
            delete header['Content-Type'];
            const form = new FormData();
            const field = inputImages.length > 1 ? 'image[]' : 'image';
            inputImages.forEach((image, index) => {
                const ext = ({ 'image/png': 'png', 'image/webp': 'webp' } as Record<string, string>)[image.type] || 'jpg';
                form.append(field, image, `image${inputImages.length > 1 ? index : ''}.${ext}`);
            });
            form.append('prompt', prompt);
            form.append('n', '1');
            if (context.IMAGE_MODEL) {
                form.append('model', context.IMAGE_MODEL);
            }
            if (context.IMAGE_SIZE) {
                form.append('size', context.IMAGE_SIZE);
            }
            body = form;
        } else {
            url = `${baseUrl}/images/generations`;
            body = JSON.stringify({
                prompt,
                n: 1,
                size: context.IMAGE_SIZE,
                model: context.IMAGE_MODEL,
            });
        }
        const controller = new AbortController();
        // 生图有独立预算(下限 180s): 沿用聊天预算时 webhook 模式只有 40s,
        // gpt-image 系列几乎必然超时。同时钳到正数, 避免负数 setTimeout 立即 abort。
        const timeout = setTimeout(() => controller.abort(), Math.max(1_000, getImageGenerationTimeoutMs()));
        let response: Response;
        let responseText: string;
        try {
            onSubmit?.();
            response = await fetch(url, { method: 'POST', headers: header, body, signal: controller.signal });
            responseText = await response.text();
        } catch (e) {
            if (controller.signal.aborted)
                throw new Error('Image API request timeout');
            throw e;
        } finally { clearTimeout(timeout); }
        let resp: any;
        try {
            resp = JSON.parse(responseText);
        } catch {
            // 脱敏: 仅上报 HTTP 状态码, 不泄露渠道 URL 和 HTML 正文
            throw new Error(`Image API error: HTTP ${response.status} (non-JSON response)`);
        }

        if (!response.ok) {
            // 透传上游结构化错误(如 429 限流原因), fallback 仅含状态码
            throw new Error(resp.error?.message || `Image API error: HTTP ${response.status}`);
        }
        if (resp.error?.message) {
            throw new Error(resp.error.message);
        }
        return imageResultFromResponse(resp);
    };
}
