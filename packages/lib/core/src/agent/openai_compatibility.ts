import type { SseChatCompatibleOptions } from '#/agent/request';
import type {
    AgentEnable,
    AgentModel,
    AgentModelList,
    ChatAgent,
    ChatAgentRequest,
    ChatAgentResponse,
    ChatStreamTextHandler,
    HistoryItem,
    ImageRenderReport,
    LLMChatParams,
} from '#/agent/types';
import type { AgentUserConfig, AgentUserConfigKey } from '#/config';
import { getStreamIdleTimeoutMs, getTextFirstContentTimeoutMs, requestChatCompletions } from '#/agent/request';
import {
    bearerHeader,
    convertStringToResponseMessages,
    extractImageContent,
    getAgentUserConfigFieldName,
    loadModelsList,
} from '#/agent/utils';
import { ENV } from '#/config';
import { imageToBase64String, renderBase64DataURI } from '#/utils/image';

export enum ImageSupportFormat {
    URL = 'url',
    BASE64 = 'base64',
}

function messagesHaveImage(messages: any[]): boolean {
    return messages.some(message => Array.isArray(message.content) && message.content.some((content: any) => (
        content.type === 'image_url' || content.type === 'image_base64' || content.type === 'image'
    )));
}

async function renderOpenAIMessage(item: HistoryItem, supportImage?: ImageSupportFormat[] | null, onImageRender?: ((report: ImageRenderReport) => void) | null, isCurrent: boolean = false): Promise<any> {
    const res: any = {
        role: item.role,
        content: item.content,
    };
    if (Array.isArray(item.content)) {
        const contents = [];
        for (const content of item.content) {
            switch (content.type) {
                case 'text':
                    contents.push({ type: 'text', text: content.text });
                    break;
                case 'image':
                    if (supportImage) {
                        const isSupportURL = supportImage.includes(ImageSupportFormat.URL);
                        const isSupportBase64 = supportImage.includes(ImageSupportFormat.BASE64);
                        const data = extractImageContent(content.image);
                        if (data.url) {
                            if (ENV.TELEGRAM_IMAGE_TRANSFER_MODE === 'base64' && isSupportBase64) {
                                // 图片下载/编码失败时跳过单张图, 不阻断整条消息。
                                // 常见场景: 历史中存有 Telegram file URL, 过期后返回 404。
                                try {
                                    contents.push(await imageToBase64String(data.url).then((data) => {
                                        return { type: 'image_url', image_url: { url: renderBase64DataURI(data) } };
                                    }));
                                    onImageRender?.({ source: isCurrent ? 'current' : 'history', ok: true, url: shortImageUrl(data.url) });
                                } catch (e) {
                                    // 旧实现只打一行日志就丢弃图片, 用户完全无感知,
                                    // 表现为"模型好像不记得我发过的图片"。这里上报失败, 由上层提示用户。
                                    console.error('renderOpenAIMessage: skip image due to fetch failure', e);
                                    onImageRender?.({
                                        source: isCurrent ? 'current' : 'history',
                                        ok: false,
                                        error: e instanceof Error ? e.message : String(e),
                                        url: shortImageUrl(data.url),
                                    });
                                }
                            } else if (isSupportURL) {
                                contents.push({ type: 'image_url', image_url: { url: data.url } });
                                onImageRender?.({ source: isCurrent ? 'current' : 'history', ok: true, url: shortImageUrl(data.url) });
                            }
                        } else if (data.base64 && isSupportBase64) {
                            contents.push({ type: 'image_base64', image_base64: { base64: data.base64 } });
                            onImageRender?.({ source: isCurrent ? 'current' : 'history', ok: true });
                        }
                    }
                    break;
                default:
                    break;
            }
        }
        res.content = contents;
    }
    return res;
}

// 日志/提示里展示图片地址时隐藏 bot token 等敏感信息
function shortImageUrl(url: string): string {
    return url.replace(/(bot)[^/]+/, '$1***');
}

export async function renderOpenAIMessages(prompt: string | undefined, items: HistoryItem[], supportImage?: ImageSupportFormat[] | null, onImageRender?: ((report: ImageRenderReport) => void) | null, currentMessageCount: number = 1): Promise<any[]> {
    // 末尾 currentMessageCount 条为当前消息, 其余为历史消息
    const currentStart = Math.max(0, items.length - currentMessageCount);
    const messages = await Promise.all(items.map((item, index) => renderOpenAIMessage(item, supportImage, onImageRender, index >= currentStart)));
    if (prompt) {
        if (ENV.SYSTEM_PROMPT_MODE === 'prepend') {
            // 部分中转渠道(如 gpt-free)会直接丢弃 system 消息, 此时把提示词并入最后一条用户消息开头。
            // 只在请求时拼接, 不写入聊天历史。
            prependPromptToLastUserMessage(messages, prompt);
        } else {
            // 清掉历史里所有 system 消息再插本轮的: 只看 messages[0] 时,
            // 历史中间夹带的 system 会留下, 变成两条 system 提示词。
            // (正常流程历史只有 user/assistant, 但外部写入或旧数据可能带 system)
            for (let i = messages.length - 1; i >= 0; i--) {
                if (messages[i].role === 'system') {
                    messages.splice(i, 1);
                }
            }
            messages.unshift({ role: 'system', content: prompt });
        }
    }
    return messages;
}

// 把系统提示词并入最后一条用户消息(兼容纯文本与多段内容两种形式)
function prependPromptToLastUserMessage(messages: any[], prompt: string): void {
    for (let i = messages.length - 1; i >= 0; i--) {
        const message = messages[i];
        if (message.role !== 'user') {
            continue;
        }
        if (typeof message.content === 'string') {
            message.content = `${prompt}\n\n${message.content}`;
        } else if (Array.isArray(message.content)) {
            const textPart = message.content.find((part: any) => part.type === 'text');
            if (textPart) {
                textPart.text = `${prompt}\n\n${textPart.text}`;
            } else {
                message.content.unshift({ type: 'text', text: prompt });
            }
        }
        return;
    }
}

export function loadOpenAIModelList(list: string, base: string, headers: Record<string, string>): Promise<string[]> {
    if (list === '') {
        list = `${base}/models`;
    }
    return loadModelsList(list, async (url): Promise<string[]> => {
        const data = await fetch(url, { headers }).then(res => res.json()) as any;
        return data.data?.map((model: any) => model.id) || [];
    });
}

type OpenAIRequestBuilder = (params: LLMChatParams, context: AgentUserConfig, stream: boolean, supportImageOverride?: ImageSupportFormat[] | null) => Promise<{ url: string; header: Record<string, string>; body: any }>;
type AgentConfigFieldGetter = (ctx: AgentUserConfig) => { base: string; key: string | null; model: string; modelsList: string; extraParams?: Record<string, any> };

interface AgentConfigFields {
    base: AgentUserConfigKey;
    key: AgentUserConfigKey;
    model: AgentUserConfigKey;
    modelsList: AgentUserConfigKey;
    extraParams: AgentUserConfigKey;
}

export function agentConfigFieldGetter(fields: AgentConfigFields): AgentConfigFieldGetter {
    return (ctx: AgentUserConfig) => ({
        base: ctx[fields.base] as string,
        key: ctx[fields.key] as string || null,
        model: ctx[fields.model] as string,
        modelsList: ctx[fields.modelsList] as string,
        extraParams: ctx[fields.extraParams] as Record<string, any> || undefined,
    });
}

export interface OpenAIRequestHook {
    stream?: (text: string) => string;
    finish?: (text: string) => string;
}

export function createOpenAIRequest(builder: OpenAIRequestBuilder, options?: SseChatCompatibleOptions, hooks?: OpenAIRequestHook): ChatAgentRequest {
    return async (params: LLMChatParams, context: AgentUserConfig, onStream: ChatStreamTextHandler | null): Promise<ChatAgentResponse> => {
        const { url, header, body } = await builder(params, context, onStream !== null);
        if (onStream && hooks?.stream) {
            const onStreamOriginal = onStream;
            onStream = (text: string) => {
                return onStreamOriginal(hooks.stream!(text));
            };
        }
        const hasImage = messagesHaveImage(body.messages || []);
        // 激进版: 统一首字超时, 不再区分图片/文字
        const requestOptions = {
            deadlineMs: params.deadlineMs,
            firstContentTimeoutMs: getTextFirstContentTimeoutMs(),
            idleTimeoutMs: getStreamIdleTimeoutMs(),
            retry: !hasImage,
        };
        let output: string;
        output = await requestChatCompletions(url, header, body, onStream, options || null, requestOptions);
        if (hooks?.finish) {
            output = hooks.finish(output);
        }
        return convertStringToResponseMessages(output);
    };
}

export function createAgentEnable(valueGetter: AgentConfigFieldGetter): AgentEnable {
    return (ctx: AgentUserConfig) => !!(valueGetter(ctx).key);
}

export function createAgentModel(valueGetter: AgentConfigFieldGetter): AgentModel {
    return (ctx: AgentUserConfig) => valueGetter(ctx).model;
}

export function createAgentModelList(valueGetter: AgentConfigFieldGetter): AgentModelList {
    return (ctx: AgentUserConfig): Promise<string[]> => {
        const { base, key, modelsList } = valueGetter(ctx);
        return loadOpenAIModelList(modelsList, base, bearerHeader(key));
    };
}

export function defaultOpenAIRequestBuilder(valueGetter: AgentConfigFieldGetter, completionsEndpoint: string = '/chat/completions', supportImage: ImageSupportFormat[] = [ImageSupportFormat.URL]): OpenAIRequestBuilder {
    return async (params: LLMChatParams, context: AgentUserConfig, stream: boolean, supportImageOverride?: ImageSupportFormat[] | null) => {
        const { prompt, messages, onImageRender, currentMessageCount } = params;
        const { base, key, model, extraParams } = valueGetter(context);
        const url = `${base}${completionsEndpoint}`;
        const header = bearerHeader(key, stream);

        const effectiveSupportImage = supportImageOverride === undefined ? supportImage : supportImageOverride;
        const renderedMessages = await renderOpenAIMessages(prompt, messages, effectiveSupportImage, onImageRender, currentMessageCount);

        const body = {
            ...(extraParams || {}),
            model,
            stream,
            messages: renderedMessages,
        };

        return { url, header, body };
    };
}

export class OpenAICompatibilityAgent implements ChatAgent {
    readonly name: string;
    readonly modelKey: string;
    readonly enable: AgentEnable;
    readonly model: AgentModel;
    readonly modelList: AgentModelList;
    readonly request: ChatAgentRequest;

    constructor(name: string, fields: AgentConfigFields, options?: SseChatCompatibleOptions, hooks?: OpenAIRequestHook) {
        this.name = name;
        this.modelKey = getAgentUserConfigFieldName(fields.model);
        const valueGetter = agentConfigFieldGetter(fields);
        this.enable = createAgentEnable(valueGetter);
        this.model = createAgentModel(valueGetter);
        this.modelList = createAgentModelList(valueGetter);
        this.request = createOpenAIRequest(defaultOpenAIRequestBuilder(valueGetter), options, hooks);
    }
}
