import type { AgentUserConfig } from '#/config';
import type {
    AdapterMessage,
    CoreAssistantMessage,
    CoreSystemMessage,
    CoreUserMessage,
    DataContent,
    FilePart,
    ImagePart,
    TextPart,
} from './message';
//  当使用 `ai` 包时，取消注释以下行并注释掉上一行
// import type { CoreAssistantMessage, CoreSystemMessage, CoreToolMessage, CoreUserMessage, DataContent } from 'ai';

export type DataItemContent = DataContent;
export type UserContentPart = TextPart | ImagePart | FilePart;

export type SystemMessageItem = CoreSystemMessage;
export type UserMessageItem = CoreUserMessage;
export type AssistantMessageItem = CoreAssistantMessage;
export type ToolMessageItem = AdapterMessage<'tool', any>;

export type ResponseMessage = AssistantMessageItem | ToolMessageItem;
export type HistoryItem = SystemMessageItem | UserMessageItem | AssistantMessageItem | ToolMessageItem;

export interface HistoryModifierResult {
    history: HistoryItem[];
    message: CoreUserMessage;
}

export type ImageRequestMode = 'none' | 'image';

export interface LLMChatParams {
    onUsage?: (totalTokens: number) => void;
    nativeDraw?: boolean;
    retry?: boolean;
    prompt?: string;
    messages: HistoryItem[];
    imageMode?: ImageRequestMode;
    deadlineMs?: number;
    /**
     * 图片渲染回调: 渲染每张图片时回调一次, 用于统计"图片是否真的送到了模型"。
     * 背景: 图片下载/编码失败时旧实现会静默跳过, 用户只能靠"模型好像不记得图"来猜,
     * 这里把结果显式暴露出来, 便于提示用户与排查问题。
     */
    onImageRender?: (report: ImageRenderReport) => void;
    /**
     * 末尾有多少条属于"当前消息"(默认 1)。当前消息为空(只带历史)时传 0,
     * 避免把最后一条历史消息误判成当前消息。
     */
    currentMessageCount?: number;
}

/** 单张图片的渲染结果 */
export interface ImageRenderReport {
    /** 图片位置: 当前消息 / 历史消息 */
    source: 'current' | 'history';
    /** 是否成功把图片内容交给模型 */
    ok: boolean;
    /** 失败原因(ok 为 false 时) */
    error?: string;
    /** 图片地址(可能已截断) */
    url?: string;
}

/** 图片加载统计 */
export interface ImageDiagCounter {
    current: { ok: number; failed: number };
    history: { ok: number; failed: number };
}

export interface ChatAgentResponse {
    text: string;
    responses: ResponseMessage[];
}

export type ChatStreamTextHandler = (text: string) => Promise<any>;
export type HistoryModifier = (history: HistoryItem[], message: UserMessageItem | null) => HistoryModifierResult;

export type AgentEnable = (context: AgentUserConfig) => boolean;
export type AgentModel = (ctx: AgentUserConfig) => string | null;
export type AgentModelList = (ctx: AgentUserConfig) => Promise<string[]>;
export type ChatAgentRequest = (params: LLMChatParams, context: AgentUserConfig, onStream: ChatStreamTextHandler | null) => Promise<ChatAgentResponse>;
// 生图请求: 传 inputImage 时走图生图/二次编辑(/images/edits), 否则纯文生图(/images/generations)。
// 多图(如用户发了一组相册)时传数组, 由具体实现决定如何上传(OpenAI 兼容接口用 image[] 多图字段)。
export type ImageAgentRequest = (prompt: string, context: AgentUserConfig, inputImage?: Blob | Blob[], onSubmit?: () => void) => Promise<string | Blob>;

export interface Agent<AgentRequest> {
    name: string;
    enable: AgentEnable;
    modelKey: string;
    model: AgentModel;
    modelList: AgentModelList;
    request: AgentRequest;
}

export interface ChatAgent extends Agent<ChatAgentRequest> {}

export interface ImageAgent extends Agent<ImageAgentRequest> {}
