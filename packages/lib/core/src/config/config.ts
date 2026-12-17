// -- 通用配置 --
export class AgentShareConfig {
    // AI提供商: auto, openai
    AI_PROVIDER = 'auto';
    // AI图片提供商: auto, openai
    AI_IMAGE_PROVIDER = 'auto';
    // 全局默认初始化消息
    SYSTEM_INIT_MESSAGE: string | null = null;
    // DEPRECATED: 全局默认初始化消息角色, 废弃此选项
    // SYSTEM_INIT_MESSAGE_ROLE = 'system';
}

// -- Open AI 配置 --
export class OpenAIConfig {
    // OpenAI API Key
    OPENAI_API_KEY: string[] = [];
    // OpenAI的模型名称
    OPENAI_CHAT_MODEL = 'gpt-4o-mini';
    // OpenAI API BASE
    OPENAI_API_BASE = 'https://api.openai.com/v1';
    // OpenAI API Extra Params
    OPENAI_API_EXTRA_PARAMS: Record<string, any> = {};
    // OpenAI Chat Models List
    OPENAI_CHAT_MODELS_LIST = '';
}

// -- 生图配置 (独立于聊天渠道) --
export class ImageGenConfig {
    // 生图渠道 API Base (与聊天渠道独立)
    IMAGE_API_BASE = '';
    // 生图渠道 API Key
    IMAGE_API_KEY: string | null = null;
    // 生图模型名称
    IMAGE_MODEL = '';
    // 生图模型列表 (管理员可通过 /imgmodels 切换)
    IMAGE_MODELS_LIST = '';
    // 图片尺寸
    IMAGE_SIZE = '1024x1024';
}

type UserConfig = AgentShareConfig & OpenAIConfig & ImageGenConfig;
export type AgentUserConfigKey = keyof UserConfig;

export class DefineKeys {
    DEFINE_KEYS: AgentUserConfigKey[] = [];
}

export type AgentUserConfig = Record<string, any> & DefineKeys & UserConfig;

// -- 只能通过环境变量覆盖的配置 --
export class EnvironmentConfig {
    // 部署模式标识: 长轮询(本地/Docker)部署时置为 true, 解除 webhook 的 40s deadline 钳制。
    // 由 local app(polling 分支)自动设置, webhook 部署保持 false。
    IS_POLLING_MODE = false;
    // 多语言支持
    LANGUAGE = 'zh-cn';
    // 检查更新的分支
    UPDATE_BRANCH = 'master';
    // Chat Complete API Timeout (秒)。
    //   - webhook (Workers) 模式: 受 40s 上限钳制(为 Telegram webhook 60s 红线预留发送时间)。
    //   - 长轮询 (本地/Docker) 模式: 受 120s 上限钳制(无 60s 红线)。设为 0 表示用模式上限。
    CHAT_COMPLETE_API_TIMEOUT = 60;
    // 纯文字请求等待首个有效内容的时间(秒)。
    CHAT_FIRST_TOKEN_TIMEOUT = 15;
    // 流式输出开始后，连续无有效活动的超时时间(秒)。
    CHAT_STREAM_IDLE_TIMEOUT = 15;

    // -- Telegram 相关 --
    //
    // Telegram API Domain
    TELEGRAM_API_DOMAIN = 'https://api.telegram.org';
    // 允许访问的Telegram Token， 设置时以逗号分隔
    TELEGRAM_AVAILABLE_TOKENS: string[] = [];
    // 默认消息模式 (HTML: LLM 返回的 markdown 转为 Telegram HTML 渲染)
    DEFAULT_PARSE_MODE = 'HTML';
    // 渲染/发送行为的固定开关(RICH_MESSAGE_MODE、EXPANDABLE_REPLY、TABLE_AS_LIST、
    // SPLIT_CODE_BLOCK、ENABLE_LINK_PREVIEW)见 config/features.ts, 不再作为配置项暴露。
    // 最小stream模式消息间隔，小于等于0则不限制
    TELEGRAM_MIN_STREAM_INTERVAL = 0;
    // 图片尺寸偏移: Telegram photo 数组按尺寸从小到大排序, 0 为最小档, -1 为最大档(最长边≤1280px)。
    // 默认取最大档保证识图/OCR清晰度(带文字的截图在低档位下完全糊掉);
    // 若担心 token 消耗可改中间档位(如 -2)。仅对“照片”生效;
    // 以“文件”方式发送的图片取原件(≤20MB), 不受此配置影响。
    // PS: 图片过大可能导致token消耗过多，或者workers超时或内存不足
    TELEGRAM_PHOTO_SIZE_OFFSET = -1;
    // 向LLM优先传递图片方式：url, base64
    TELEGRAM_IMAGE_TRANSFER_MODE = 'base64';
    // 模型列表列数
    MODEL_LIST_COLUMNS = 1;

    // --  权限相关 --

    //
    // 允许所有人使用
    I_AM_A_GENEROUS_PERSON = false;
    // 白名单
    CHAT_WHITE_LIST: string[] = [];
    // 管理员用户 ID 白名单, 逗号分隔。仅这些用户可以执行管理命令(/models、/imgmodels、/system 等)。
    // 为空时回退到群聊角色判断(群管理员/群主)。
    ADMIN_USER_IDS: string[] = [];
    // 用户配置
    LOCK_USER_CONFIG_KEYS: AgentUserConfigKey[] = [
        // 默认为API BASE 防止被替换导致token 泄露
        'OPENAI_API_BASE',
    ];

    // -- 群组相关 --
    //
    // 允许访问的Telegram Token 对应的Bot Name， 设置时以逗号分隔
    TELEGRAM_BOT_NAME: string[] = [];
    // 群组白名单
    CHAT_GROUP_WHITE_LIST: string[] = [];
    // 群组机器人开关
    GROUP_CHAT_BOT_ENABLE = true;
    // 群组机器人共享模式,关闭后，一个群组只有一个会话和配置。开启的话群组的每个人都有自己的会话上下文
    GROUP_CHAT_BOT_SHARE_MODE = true;
    // 群聊触发前缀: 群聊中以该前缀开头的消息会触发 bot 回复, 无需 @bot。
    // 前缀后跟空格或直接接内容均可, 例如 ".小助手 你好" / ".小助手你好" 均触发, 前缀本身不发给 LLM。
    // 设为空字符串则关闭前缀触发, 只保留 @bot / 回复 bot 触发。
    GROUP_TRIGGER_PREFIX = '.小助手';

    // 群友模式独立于群白名单，未显式指定群时关闭。
    GROUP_COMPANION_ENABLE = false;
    GROUP_COMPANION_CHATS: string[] = [];
    GROUP_COMPANION_ALIASES: string[] = [];
    GROUP_PROACTIVE_ENABLE = false;
    GROUP_PROACTIVE_DRY_RUN = true;
    GROUP_PROACTIVE_GATE_MODEL = '';
    GROUP_PROACTIVE_SCORE_THRESHOLD = 85;
    GROUP_PROACTIVE_DEBOUNCE_MS = 5000;
    GROUP_PROACTIVE_UNANSWERED_DELAY_SEC = 15;
    GROUP_PROACTIVE_COOLDOWN_SEC = 300;
    GROUP_PROACTIVE_MAX_PER_HOUR = 5;
    GROUP_PROACTIVE_GATE_MAX_PER_HOUR = 20;
    GROUP_PROACTIVE_GATE_MAX_PER_DAY = 150;
    GROUP_PROACTIVE_GATE_DAILY_TOKEN_CAP = 200000;
    GROUP_PROACTIVE_RECENT_LIMIT = 25;
    GROUP_PROACTIVE_WINDOW_MINUTES = 30;
    GROUP_TOOL_MODE: 'prompt' | 'native' = 'prompt';
    GROUP_AUTO_IMAGE_ENABLE = true;
    GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE = false;
    GROUP_AUTO_IMAGE_PROACTIVE_ENABLE = false;
    GROUP_IMAGE_BUDGET_INCLUDE_COMMANDS = false;
    GROUP_AUTO_IMAGE_MAX_PER_HOUR = 3;
    GROUP_AUTO_IMAGE_MAX_PER_DAY = 12;
    GROUP_AUTO_IMAGE_COOLDOWN_SEC = 180;
    GROUP_AUTO_IMAGE_USER_COOLDOWN_SEC = 60;
    GROUP_COMPANION_VISION_IMAGES = 0;
    GROUP_PERSONA_PROMPT = '';

    // -- 历史记录相关 --
    //
    // 为了避免4096字符限制，将消息删减
    AUTO_TRIM_HISTORY = true;
    // 最大历史记录长度
    MAX_HISTORY_LENGTH = 20;
    // 最大消息长度
    MAX_TOKEN_LENGTH = -1;
    // Image占位符: 当此环境变量存在时，则历史记录中的图片将被替换为此占位符
    HISTORY_IMAGE_PLACEHOLDER: string | null = null;
    // 会话闲时自动重置: 距上次对话超过此秒数则自动开新会话, 避免长时间后强行耦合旧上下文。0 表示禁用。
    SESSION_IDLE_TIMEOUT = 1800;
    // 私聊会话闲时重置: 默认 0 = 不重置(私聊隔段时间继续之前话题是自然诉求)。
    // 设为正秒数则私聊在闲置超时后同样自动开新会话。
    SESSION_IDLE_TIMEOUT_PRIVATE = 0;
    // /clear 是否同时清空会话历史(联动 /new)。设为 false 则只清 Telegram 屏幕消息。
    CLEAR_ALSO_RESETS_HISTORY = true;

    // -- 特性开关 --
    //
    // 系统提示词(SYSTEM_INIT_MESSAGE)的发送方式:
    // - system: 作为标准 system 角色消息发送(默认, 兼容性最好)
    // - prepend: 并入最后一条用户消息开头。部分中转渠道(如 gpt-free)会直接丢弃 system 消息, 用这个模式才生效
    SYSTEM_PROMPT_MODE: 'system' | 'prepend' = 'system';
    // 隐藏部分命令按钮
    HIDE_COMMAND_BUTTONS: string[] = [];
    // 显示快捷回复按钮
    SHOW_REPLY_BUTTON = false;
    // 默认附带被回复消息的内容；本 bot 的问答查不到对应历史时也以此兜底。
    EXTRA_MESSAGE_CONTEXT = true;
    // 额外引用多媒体消息特性: image
    EXTRA_MESSAGE_MEDIA_COMPATIBLE = ['image'];
    // 人类讨论串上下文: 引用群友消息时，将实际回复链按时间顺序拼入提问。
    // 群聊需在 BotFather /setprivacy 关闭隐私模式(或设 bot 为管理员)才能收到链上全部消息。
    REPLY_THREAD_CONTEXT = true;
    // 回复生图结果直接二次编辑: 对 bot 自己发送的生成图(含 /img、.生图 及历史编辑结果),
    // 直接回复该图片 + 修改要求即可继续编辑, 无需再带 /img 命令。
    // 约束: 只对 bot 发送的图片生效, 回复别人发的图不触发编辑(仍走普通聊天)。
    IMAGE_EDIT_ON_REPLY = true;

    // -- /av 命令 (javranking.cc 榜单随机推荐) --
    //
    // 卡片上带一句中文剧情(来自 airav, 每张卡片现抓一次; 站方被 Cloudflare 拦时自动省略这一行)
    AV_SYNOPSIS = true;
    // 战力分门槛, 调高只推高分作品(>=300 基本就是神作)
    AV_MIN_SCORE = 0;
    // 卡片里最多显示几个题材标签
    AV_MAX_TAGS = 6;
    // 卡片里最多显示几个演员
    AV_MAX_ACTORS = 3;
    // 默认推荐只在站点「今天冲哪个」精选池(约 529 部)里挑; 带任何条件时自动改为全库筛选,
    // 选中池且池子拉不到时退化为全库随机。
    AV_USE_LUCKY_POOL = true;
    // 数据请求超时(秒)
    AV_TIMEOUT = 20;
    // 两次数据请求的最小间隔(毫秒): 一条命令五六个请求, 300ms 足够客气, 别把站方惹毛
    AV_REQUEST_DELAY = 300;
    // 发完卡片后是否删掉那条 /av 命令。默认不删(和 /img 生图一致):
    // 卡片会 reply 到命令上, 删了命令之后引用头会变成"原始消息已删除"; 留着也方便回看当时查了什么。
    AV_DELETE_COMMAND = false;
    // 封面用剧透遮挡(点一下才显示)
    AV_SPOILER = true;
    // ed2k 资源索引文件: 由 scripts/ltx-pull.mjs 手动更新, /av 只读不联网。
    // 文件名和格式与 jr_av.py 的 jr_ltx.json 一致, 两边的文件可以直接互换。
    // 留空 = 不显示 ed2k 段落。Workers 版没有文件系统, 填了也不生效。
    AV_LTX_FILE = '';

    // -- 模式开关 --

    //
    // 使用流模式
    STREAM_MODE = true;
    // 安全模式
    SAFE_MODE = true;
    // 调试模式
    DEBUG_MODE = false;
    // 开发模式
    DEV_MODE = false;
}
