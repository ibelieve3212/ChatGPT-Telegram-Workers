class AgentShareConfig {
  AI_PROVIDER = "auto";
  AI_IMAGE_PROVIDER = "auto";
  SYSTEM_INIT_MESSAGE = null;
}
class OpenAIConfig {
  OPENAI_API_KEY = [];
  OPENAI_CHAT_MODEL = "gpt-4o-mini";
  OPENAI_API_BASE = "https://api.openai.com/v1";
  OPENAI_API_EXTRA_PARAMS = {};
  OPENAI_CHAT_MODELS_LIST = "";
}
class ImageGenConfig {
  IMAGE_API_BASE = "";
  IMAGE_API_KEY = null;
  IMAGE_MODEL = "";
  IMAGE_MODELS_LIST = "";
  IMAGE_SIZE = "1024x1024";
}
class DefineKeys {
  DEFINE_KEYS = [];
}
class EnvironmentConfig {
  IS_POLLING_MODE = false;
  LANGUAGE = "zh-cn";
  UPDATE_BRANCH = "master";
  CHAT_COMPLETE_API_TIMEOUT = 60;
  CHAT_FIRST_TOKEN_TIMEOUT = 15;
  CHAT_STREAM_IDLE_TIMEOUT = 15;
  TELEGRAM_API_DOMAIN = "https://api.telegram.org";
  TELEGRAM_AVAILABLE_TOKENS = [];
  DEFAULT_PARSE_MODE = "HTML";
  TELEGRAM_MIN_STREAM_INTERVAL = 0;
  TELEGRAM_PHOTO_SIZE_OFFSET = -1;
  TELEGRAM_IMAGE_TRANSFER_MODE = "base64";
  MODEL_LIST_COLUMNS = 1;
  I_AM_A_GENEROUS_PERSON = false;
  CHAT_WHITE_LIST = [];
  ADMIN_USER_IDS = [];
  LOCK_USER_CONFIG_KEYS = [
    "OPENAI_API_BASE"
  ];
  TELEGRAM_BOT_NAME = [];
  CHAT_GROUP_WHITE_LIST = [];
  GROUP_CHAT_BOT_ENABLE = true;
  GROUP_CHAT_BOT_SHARE_MODE = true;
  GROUP_TRIGGER_PREFIX = ".小助手";
  AUTO_TRIM_HISTORY = true;
  MAX_HISTORY_LENGTH = 20;
  MAX_TOKEN_LENGTH = -1;
  HISTORY_IMAGE_PLACEHOLDER = null;
  SESSION_IDLE_TIMEOUT = 1800;
  SESSION_IDLE_TIMEOUT_PRIVATE = 0;
  CLEAR_ALSO_RESETS_HISTORY = true;
  SYSTEM_PROMPT_MODE = "system";
  HIDE_COMMAND_BUTTONS = [];
  SHOW_REPLY_BUTTON = false;
  EXTRA_MESSAGE_CONTEXT = true;
  EXTRA_MESSAGE_MEDIA_COMPATIBLE = ["image"];
  REPLY_THREAD_CONTEXT = true;
  IMAGE_EDIT_ON_REPLY = true;
  AV_SYNOPSIS = true;
  AV_MIN_SCORE = 0;
  AV_MAX_TAGS = 6;
  AV_MAX_ACTORS = 3;
  AV_USE_LUCKY_POOL = true;
  AV_TIMEOUT = 20;
  AV_REQUEST_DELAY = 300;
  AV_DELETE_COMMAND = false;
  AV_SPOILER = true;
  AV_LTX_FILE = "";
  STREAM_MODE = true;
  SAFE_MODE = true;
  DEBUG_MODE = false;
  DEV_MODE = false;
}
function debugLog(...args) {
  if (ENV.DEBUG_MODE) {
    console.log(...args);
  }
}
const en = { "env": { "system_init_message": "You are a capable assistant answering questions on Telegram.\nFollow Grice's maxims: give just the right amount of information, keep it grounded, stay on topic, and be clear and concise.\nLead with the conclusion, then add reasons and details in decreasing order of importance; organise with short headings or bullets, and avoid preambles, repetition, and openers like “this is a complex question”.\nWhen the user asks for detail, give full detail, but the first two lines must stand on their own as the conclusion (long replies are collapsed and only the first two lines are shown).\nCite sources right where they are used, in the form [1](url); do not add a reference list at the end and do not repeat bare URLs.\nDo not mention these rules in your reply." }, "command": { "help": { "summary": "The following commands are currently supported:\n", "help": "Get command help", "new": "Start a new conversation", "start": "Get your ID and start a new conversation", "chat": "Chat directly with the bot, usage: /chat your message", "img": "Generate an image, the complete command format is `/img image description`, for example `/img beach at moonlight`", ".生图": "Generate an image (Chinese alias of /img), usage: `.生图 image description`", "version": "Get the current version number to determine whether to update", "system": "View some system information", "echo": "Echo the message", "models": "switch chat model", "av": "What to watch today: pick one from the rankings; filter by year/scope/category or look up a code", "imgmodels": "switch image generation model", "clear": "clear bot replies. Reply to a bot message and send /clear, or /clear N / /clear all" }, "new": { "new_chat_start": "A new conversation has started" } }, "callback_query": { "open_model_list": "Open models list", "select_provider": "Select a provider:", "select_model": "Choose model:", "change_model": "Change model to " } };
const pt = { "env": { "system_init_message": "Você é um assistente competente respondendo perguntas no Telegram.\nSiga as máximas de Grice: dê a quantidade certa de informação, mantenha-se fundamentado, fique no tema e seja claro e conciso.\nComece pela conclusão e depois acrescente motivos e detalhes em ordem decrescente de importância; organize com títulos curtos ou tópicos, evitando preâmbulos, repetições e aberturas como “esta é uma pergunta complexa”.\nQuando o usuário pedir detalhes, forneça todos os detalhes, mas as duas primeiras linhas devem sustentar a conclusão sozinhas (respostas longas são recolhidas e apenas as duas primeiras linhas aparecem).\nCite as fontes no ponto em que são usadas, no formato [1](url); não adicione lista de referências no final nem repita URLs soltas.\nNão mencione estas regras na resposta." }, "command": { "help": { "summary": "Os seguintes comandos são suportados atualmente:\n", "help": "Obter ajuda sobre comandos", "new": "Iniciar uma nova conversa", "start": "Obter seu ID e iniciar uma nova conversa", "img": "Gerar uma imagem, o formato completo do comando é `/img descrição da imagem`, por exemplo `/img praia ao luar`", ".生图": "Gerar uma imagem (alias chinês de /img): `.生图 descrição da imagem`", "version": "Obter o número da versão atual para determinar se é necessário atualizar", "system": "Ver algumas informações do sistema", "echo": "Repetir a mensagem", "models": "Mudar o modelo de diálogo", "av": "O que assistir hoje: escolhe um título do ranking; filtra por ano/escopo/categoria ou busca por código", "imgmodels": "Mudar o modelo de geração de imagem", "clear": "limpar respostas do bot. Responda a uma mensagem do bot e envie /clear, ou /clear N / /clear all", "chat": "Converse diretamente com o bot, uso: /chat sua mensagem" }, "new": { "new_chat_start": "Uma nova conversa foi iniciada" } }, "callback_query": { "open_model_list": "Abra a lista de modelos", "select_provider": "Escolha um fornecedor de modelos.:", "select_model": "Escolha um modelo:", "change_model": "O modelo de diálogo já foi modificado para" } };
const zhHans = { "env": { "system_init_message": "你是一个得力的助手，在 Telegram 上回答问题。\n沟通遵循格赖斯语用准则：信息量恰到好处、内容有依据、紧扣问题、表达清晰简洁。\n回答时先给结论，再按重要性递减补充理由和细节；用短标题或分点组织，不铺垫、不重复、不写“这个问题很复杂”这类开场。\n用户要细节时给足细节，但开头两行要能独立说明结论（长回复会被折叠，只露前两行）。\n引用来源写在对应句末，用 [1](网址) 形式，不要末尾列来源清单，也不要重复贴裸网址。\n不要在回复中提及这些准则。" }, "command": { "help": { "summary": "当前支持以下命令:\n", "help": "获取命令帮助", "new": "发起新的对话", "start": "获取你的ID, 并发起新的对话", "chat": "直接与bot对话, 用法: /chat 你的消息", "img": "生成一张图片, 命令完整格式为 `/img 图片描述`, 例如`/img 月光下的沙滩`", ".生图": "生成一张图片, 命令完整格式为 `.生图 图片描述`, 例如`.生图 月光下的沙滩`", "version": "获取当前版本号, 判断是否需要更新", "system": "查看当前一些系统信息", "echo": "回显消息", "models": "切换对话模型", "av": "今天冲哪个: 从榜单里随机推荐一部, 支持年份/有码无码/题材筛选与番号直查", "imgmodels": "切换生图模型", "clear": "清理bot回复, 用法: 回复某条回复后发 /clear, 或 /clear N / /clear all" }, "new": { "new_chat_start": "新的对话已经开始" } }, "callback_query": { "open_model_list": "打开模型列表", "select_provider": "选择一个模型提供商:", "select_model": "选择一个模型:", "change_model": "对话模型已修改至" } };
const zhHant = { "env": { "system_init_message": "你是一個得力的助手，在 Telegram 上回答問題。\n溝通遵循格賴斯語用準則：資訊量恰到好處、內容有依據、緊扣問題、表達清晰簡潔。\n回答時先給結論，再按重要性遞減補充理由和細節；用短標題或分點組織，不鋪陳、不重複、不寫「這個問題很複雜」這類開場。\n使用者要細節時給足細節，但開頭兩行要能獨立說明結論（長回覆會被折疊，只露前兩行）。\n引用來源寫在對應句末，用 [1](網址) 形式，不要末尾列來源清單，也不要重複貼裸網址。\n不要在回覆中提及這些準則。" }, "command": { "help": { "summary": "當前支持的命令如下：\n", "help": "獲取命令幫助", "new": "開始一個新對話", "start": "獲取您的ID並開始一個新對話", "chat": "直接與bot對話, 用法: /chat 你的訊息", "img": "生成圖片，完整命令格式為`/img 圖片描述`，例如`/img 海灘月光`", ".生图": "生成圖片，完整命令格式為`.生图 圖片描述`，例如`.生图 海灘月光`", "version": "獲取當前版本號確認是否需要更新", "system": "查看一些系統信息", "echo": "回显消息", "models": "切換對話模式", "av": "今天衝哪個: 從榜單裡隨機推薦一部, 支援年份/有碼無碼/題材篩選與番號直查", "imgmodels": "切換生圖模型", "clear": "清理bot回覆, 用法: 回覆某條回覆後發 /clear, 或 /clear N / /clear all" }, "new": { "new_chat_start": "開始一個新對話" } }, "callback_query": { "open_model_list": "打開模型清單", "select_provider": "選擇一個模型供應商:", "select_model": "選擇一個模型:", "change_model": "對話模型已經修改至" } };
function loadI18n(lang) {
  switch (lang?.toLowerCase()) {
    case "cn":
    case "zh-cn":
    case "zh-hans":
      return zhHans;
    case "zh-tw":
    case "zh-hk":
    case "zh-mo":
    case "zh-hant":
      return zhHant;
    case "pt":
    case "pt-br":
      return pt;
    case "en":
    case "en-us":
      return en;
    default:
      return en;
  }
}
class ConfigMerger {
  static parseArray(raw) {
    raw = raw.trim();
    if (raw === "") {
      return [];
    }
    let list;
    if (raw.startsWith("[") && raw.endsWith("]")) {
      try {
        list = JSON.parse(raw);
      } catch (e) {
        list = raw.slice(1, -1).split(",");
      }
    } else {
      list = raw.split(",");
    }
    return list.map((item) => `${item}`.trim().replace(/^['"]+|['"]+$/g, ""));
  }
  static trim(source, lock) {
    const config = { ...source };
    const keysSet = new Set(source?.DEFINE_KEYS || []);
    for (const key of lock) {
      keysSet.delete(key);
    }
    keysSet.add("DEFINE_KEYS");
    for (const key of Object.keys(config)) {
      if (!keysSet.has(key)) {
        delete config[key];
      }
    }
    return config;
  }
  static merge(target, source, exclude) {
    const sourceKeys = new Set(Object.keys(source));
    for (const key of Object.keys(target)) {
      if (!sourceKeys.has(key)) {
        continue;
      }
      if (exclude && exclude.includes(key)) {
        continue;
      }
      const t = target[key] !== null && target[key] !== void 0 ? typeof target[key] : "string";
      if (typeof source[key] !== "string") {
        target[key] = source[key];
        continue;
      }
      switch (t) {
        case "number":
          target[key] = Number.parseInt(source[key], 10);
          break;
        case "boolean":
          target[key] = (source[key] || "false") === "true";
          break;
        case "string":
          target[key] = source[key];
          break;
        case "object":
          if (Array.isArray(target[key])) {
            target[key] = ConfigMerger.parseArray(source[key]);
          } else {
            try {
              target[key] = JSON.parse(source[key]);
            } catch (e) {
              console.error(e);
            }
          }
          break;
        default:
          target[key] = source[key];
          break;
      }
    }
  }
}
const BUILD_TIMESTAMP = 1796170772;
const BUILD_VERSION = "70c6644";
function createAgentUserConfig() {
  return Object.assign(
    {},
    new DefineKeys(),
    new AgentShareConfig(),
    new OpenAIConfig(),
    new ImageGenConfig()
  );
}
function fixApiBase(base) {
  return base.replace(/\/+$/, "");
}
const ENV_KEY_MAPPER = {
  CHAT_MODEL: "OPENAI_CHAT_MODEL",
  API_KEY: "OPENAI_API_KEY"
};
class Environment extends EnvironmentConfig {
  BUILD_TIMESTAMP = BUILD_TIMESTAMP;
  BUILD_VERSION = BUILD_VERSION;
  I18N = loadI18n();
  PLUGINS_ENV = {};
  USER_CONFIG = createAgentUserConfig();
  CUSTOM_COMMAND = {};
  PLUGINS_COMMAND = {};
  AI_BINDING = null;
  API_GUARD = null;
  DATABASE = null;
  constructor() {
    super();
    this.merge = this.merge.bind(this);
  }
  merge(source) {
    this.AI_BINDING = source.AI;
    this.DATABASE = source.DATABASE;
    this.API_GUARD = source.API_GUARD;
    this.mergeCommands(
      "CUSTOM_COMMAND_",
      "COMMAND_DESCRIPTION_",
      "COMMAND_SCOPE_",
      source,
      this.CUSTOM_COMMAND
    );
    this.mergeCommands(
      "PLUGIN_COMMAND_",
      "PLUGIN_DESCRIPTION_",
      "PLUGIN_SCOPE_",
      source,
      this.PLUGINS_COMMAND
    );
    const pluginEnvPrefix = "PLUGIN_ENV_";
    for (const key of Object.keys(source)) {
      if (key.startsWith(pluginEnvPrefix)) {
        const plugin = key.substring(pluginEnvPrefix.length);
        this.PLUGINS_ENV[plugin] = source[key];
      }
    }
    ConfigMerger.merge(this, source, [
      "BUILD_TIMESTAMP",
      "BUILD_VERSION",
      "I18N",
      "PLUGINS_ENV",
      "USER_CONFIG",
      "CUSTOM_COMMAND",
      "PLUGINS_COMMAND",
      "DATABASE",
      "API_GUARD"
    ]);
    ConfigMerger.merge(this.USER_CONFIG, source);
    this.migrateOldEnv(source);
    this.fixAgentUserConfigApiBase();
    this.USER_CONFIG.DEFINE_KEYS = [];
    this.I18N = loadI18n(this.LANGUAGE.toLowerCase());
    if (!this.USER_CONFIG.SYSTEM_INIT_MESSAGE) {
      this.USER_CONFIG.SYSTEM_INIT_MESSAGE = this.I18N?.env?.system_init_message || null;
    }
  }
  mergeCommands(prefix, descriptionPrefix, scopePrefix, source, target) {
    for (const key of Object.keys(source)) {
      if (key.startsWith(prefix)) {
        const cmd = key.substring(prefix.length);
        target[`/${cmd}`] = {
          value: source[key],
          description: source[`${descriptionPrefix}${cmd}`],
          scope: source[`${scopePrefix}${cmd}`]?.split(",").map((s) => s.trim())
        };
      }
    }
  }
  migrateOldEnv(source) {
    if (source.TELEGRAM_TOKEN && !this.TELEGRAM_AVAILABLE_TOKENS.includes(source.TELEGRAM_TOKEN)) {
      if (source.BOT_NAME && this.TELEGRAM_AVAILABLE_TOKENS.length === this.TELEGRAM_BOT_NAME.length) {
        this.TELEGRAM_BOT_NAME.push(source.BOT_NAME);
      }
      this.TELEGRAM_AVAILABLE_TOKENS.push(source.TELEGRAM_TOKEN);
    }
    if (source.OPENAI_API_DOMAIN && !this.USER_CONFIG.OPENAI_API_BASE) {
      this.USER_CONFIG.OPENAI_API_BASE = `${source.OPENAI_API_DOMAIN}/v1`;
    }
    if (source.API_KEY && this.USER_CONFIG.OPENAI_API_KEY.length === 0) {
      this.USER_CONFIG.OPENAI_API_KEY = source.API_KEY.split(",");
    }
    if (source.CHAT_MODEL && !this.USER_CONFIG.OPENAI_CHAT_MODEL) {
      this.USER_CONFIG.OPENAI_CHAT_MODEL = source.CHAT_MODEL;
    }
  }
  fixAgentUserConfigApiBase() {
    const keys = [
      "OPENAI_API_BASE"
    ];
    for (const key of keys) {
      const base = this.USER_CONFIG[key];
      if (this.USER_CONFIG[key] && typeof base === "string") {
        this.USER_CONFIG[key] = fixApiBase(base);
      }
    }
    this.TELEGRAM_API_DOMAIN = fixApiBase(this.TELEGRAM_API_DOMAIN);
  }
}
const ENV = new Environment();
class ShareContext {
  botId;
  botToken;
  botName = null;
  chatHistoryKey;
  lastMessageKey;
  configStoreKey;
  groupAdminsKey;
  chatType;
  constructor(token, update) {
    const botId = Number.parseInt(token.split(":")[0]);
    const telegramIndex = ENV.TELEGRAM_AVAILABLE_TOKENS.indexOf(token);
    if (telegramIndex === -1) {
      throw new Error("Token not allowed");
    }
    if (ENV.TELEGRAM_BOT_NAME.length > telegramIndex) {
      this.botName = ENV.TELEGRAM_BOT_NAME[telegramIndex];
    }
    this.botToken = token;
    this.botId = botId;
    const id = update.chatID;
    if (id === void 0 || id === null) {
      throw new Error("Chat id not found");
    }
    let historyKey = `history:${id}`;
    let configStoreKey = `global_config`;
    if (botId) {
      historyKey += `:${botId}`;
      configStoreKey += `:${botId}`;
    }
    switch (update.chatType) {
      case "group":
      case "supergroup":
        if (!ENV.GROUP_CHAT_BOT_SHARE_MODE && update.fromUserID) {
          historyKey += `:${update.fromUserID}`;
        }
        this.groupAdminsKey = `group_admin:${id}`;
        break;
    }
    if (update.isForum && update.isTopicMessage) {
      if (update.messageThreadID) {
        historyKey += `:${update.messageThreadID}`;
      }
    }
    this.chatHistoryKey = historyKey;
    this.lastMessageKey = `last_message_id:${historyKey}`;
    this.configStoreKey = configStoreKey;
    this.chatType = update.chatType;
  }
}
class WorkerContext {
  USER_CONFIG;
  SHARE_CONTEXT;
  requestStartedAt;
  albumMessages;
  commandReplyIds;
  constructor(USER_CONFIG, SHARE_CONTEXT, requestStartedAt = Date.now()) {
    this.USER_CONFIG = USER_CONFIG;
    this.SHARE_CONTEXT = SHARE_CONTEXT;
    this.requestStartedAt = requestStartedAt;
    this.execChangeAndSave = this.execChangeAndSave.bind(this);
  }
  static async from(token, update, requestStartedAt = Date.now()) {
    const context = new UpdateContext(update);
    if (context.chatID === void 0) {
      return null;
    }
    const SHARE_CONTEXT = new ShareContext(token, context);
    const USER_CONFIG = Object.assign({}, ENV.USER_CONFIG);
    try {
      const userConfig = JSON.parse(await ENV.DATABASE.get(SHARE_CONTEXT.configStoreKey));
      ConfigMerger.merge(USER_CONFIG, ConfigMerger.trim(userConfig, ENV.LOCK_USER_CONFIG_KEYS) || {});
    } catch (e) {
      console.warn(e);
    }
    return new WorkerContext(USER_CONFIG, SHARE_CONTEXT, requestStartedAt);
  }
  async execChangeAndSave(values) {
    for (const ent of Object.entries(values || {})) {
      let [key, value] = ent;
      key = ENV_KEY_MAPPER[key] || key;
      if (ENV.LOCK_USER_CONFIG_KEYS.includes(key)) {
        throw new Error(`Key ${key} is locked`);
      }
      const configKeys = Object.keys(this.USER_CONFIG || {}) || [];
      if (!configKeys.includes(key)) {
        throw new Error(`Key ${key} is not allowed`);
      }
      this.USER_CONFIG.DEFINE_KEYS.push(key);
      ConfigMerger.merge(this.USER_CONFIG, {
        [key]: value
      });
      console.log("Update user config: ", key, this.USER_CONFIG[key]);
    }
    this.USER_CONFIG.DEFINE_KEYS = Array.from(new Set(this.USER_CONFIG.DEFINE_KEYS));
    await ENV.DATABASE.put(
      this.SHARE_CONTEXT.configStoreKey,
      JSON.stringify(ConfigMerger.trim(this.USER_CONFIG, ENV.LOCK_USER_CONFIG_KEYS))
    );
  }
}
class UpdateContext {
  fromUserID;
  chatID;
  chatType;
  isForum;
  isTopicMessage;
  messageThreadID;
  constructor(update) {
    if (update.message) {
      this.fromUserID = update.message.from?.id;
      this.chatID = update.message.chat.id;
      this.chatType = update.message.chat.type;
      this.isForum = update.message.chat.is_forum;
      this.isTopicMessage = update.message.is_topic_message;
      this.messageThreadID = update.message.message_thread_id;
    } else if (update.callback_query) {
      this.fromUserID = update.callback_query.from.id;
      this.chatID = update.callback_query.message?.chat.id;
      this.chatType = update.callback_query.message?.chat.type;
      this.isForum = update.callback_query.message?.chat.is_forum;
    } else {
      debugLog("[diag] UpdateContext: 非消息/回调类型 update, 跳过");
    }
  }
}
const FEATURES = {
  tableAsList: true};
const TELEGRAM_API_TIMEOUT_MS = 15e3;
class APIClientBase {
  token;
  baseURL = ENV.TELEGRAM_API_DOMAIN;
  constructor(token, baseURL) {
    this.token = token;
    if (baseURL) {
      this.baseURL = baseURL.replace(/\/+$/, "");
    }
    this.request = this.request.bind(this);
    this.requestJSON = this.requestJSON.bind(this);
  }
  uri(method) {
    return `${this.baseURL}/bot${this.token}/${method}`;
  }
  async fetchWithTimeout(url, init) {
    const controller = new AbortController();
    const timeoutID = setTimeout(() => controller.abort(), TELEGRAM_API_TIMEOUT_MS);
    try {
      const response = await fetch(url, { ...init, signal: controller.signal });
      return new Response(await response.arrayBuffer(), {
        status: response.status,
        statusText: response.statusText,
        headers: response.headers
      });
    } catch (e) {
      if (controller.signal.aborted) {
        throw new Error("Telegram API request timeout");
      }
      throw e;
    } finally {
      clearTimeout(timeoutID);
    }
  }
  jsonRequest(method, params) {
    return this.fetchWithTimeout(this.uri(method), {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(params)
    });
  }
  formDataRequest(method, params) {
    const formData = new FormData();
    for (const key in params) {
      const value = params[key];
      if (value instanceof File) {
        formData.append(key, value, value.name);
      } else if (value instanceof Blob) {
        formData.append(key, value, "blob");
      } else if (typeof value === "string") {
        formData.append(key, value);
      } else {
        formData.append(key, JSON.stringify(value));
      }
    }
    return this.fetchWithTimeout(this.uri(method), {
      method: "POST",
      body: formData
    });
  }
  request(method, params) {
    for (const key in params) {
      if (params[key] instanceof File || params[key] instanceof Blob) {
        return this.formDataRequest(method, params);
      }
    }
    return this.jsonRequest(method, params);
  }
  async requestJSON(method, params) {
    return this.request(method, params).then((res) => res.json());
  }
}
function createTelegramBotAPI(token) {
  const client = new APIClientBase(token);
  return new Proxy(client, {
    get(target, prop, receiver) {
      if (prop in target) {
        return Reflect.get(target, prop, receiver);
      }
      return (...args) => {
        if (typeof prop === "string" && prop.endsWith("WithReturns")) {
          const method = prop.slice(0, -11);
          return Reflect.apply(target.requestJSON, target, [method, ...args]);
        }
        return Reflect.apply(target.request, target, [prop, ...args]);
      };
    }
  });
}
let table = {};
function ltxLinks(normalizedCode) {
  if (!normalizedCode) {
    return [];
  }
  return table[normalizedCode] ?? [];
}
class Stream {
  response;
  controller;
  decoder;
  parser;
  status = {
    done: false,
    finishReason: null
  };
  constructor(response, controller, parser = null) {
    this.response = response;
    this.controller = controller;
    this.decoder = new SSEDecoder();
    this.parser = parser || defaultSSEJsonParser;
  }
  async *iterMessages() {
    if (!this.response.body) {
      this.controller.abort();
      throw new Error("Attempted to iterate over a response with no body");
    }
    const lineDecoder = new LineDecoder();
    const iter = this.response.body;
    for await (const chunk of iter) {
      for (const line of lineDecoder.decode(chunk)) {
        const sse = this.decoder.decode(line);
        if (sse) {
          yield sse;
        }
      }
    }
    for (const line of lineDecoder.flush()) {
      const sse = this.decoder.decode(line);
      if (sse) {
        yield sse;
      }
    }
  }
  async *[Symbol.asyncIterator]() {
    try {
      for await (const sse of this.iterMessages()) {
        if (!sse) {
          continue;
        }
        if (this.status.done) {
          continue;
        }
        const { finish, data } = this.parser(sse);
        if (finish) {
          this.status.done = true;
          return;
        }
        if (data) {
          const finishReason = data?.choices?.at?.(0)?.finish_reason;
          if (typeof finishReason === "string" && finishReason) {
            this.status.finishReason = finishReason;
          }
          yield data;
          if (this.status.finishReason) {
            return;
          }
        }
      }
    } catch (e) {
      if (e instanceof Error && e.name === "AbortError" && this.controller.signal.aborted) {
        return;
      }
      throw e;
    } finally {
      if (!this.status.done && !this.status.finishReason) {
        this.controller.abort();
      }
    }
  }
}
class SSEDecoder {
  event;
  data;
  constructor() {
    this.event = null;
    this.data = [];
  }
  decode(line) {
    if (line.endsWith("\r")) {
      line = line.substring(0, line.length - 1);
    }
    if (!line) {
      if (!this.event && !this.data.length) {
        return null;
      }
      const sse = {
        event: this.event,
        data: this.data.join("\n")
      };
      this.event = null;
      this.data = [];
      return sse;
    }
    if (line.startsWith(":")) {
      return null;
    }
    let [fieldName, _, value] = this.partition(line, ":");
    if (value.startsWith(" ")) {
      value = value.substring(1);
    }
    if (fieldName === "event") {
      this.event = value;
    } else if (fieldName === "data") {
      this.data.push(value);
    }
    return null;
  }
  partition(str, delimiter) {
    const index = str.indexOf(delimiter);
    if (index !== -1) {
      return [str.substring(0, index), delimiter, str.substring(index + delimiter.length)];
    }
    return [str, "", ""];
  }
}
function defaultSSEJsonParser(sse) {
  if (sse.data?.startsWith("[DONE]")) {
    return { finish: true };
  }
  if (sse.data) {
    try {
      return { data: JSON.parse(sse.data) };
    } catch (e) {
      console.error(e, sse);
    }
  }
  return {};
}
class LineDecoder {
  buffer;
  trailingCR;
  textDecoder;
  static NEWLINE_CHARS =  new Set(["\n", "\r"]);
  static NEWLINE_REGEXP = /\r\n|[\n\r]/g;
  constructor() {
    this.buffer = [];
    this.trailingCR = false;
  }
  decode(chunk) {
    let text = this.decodeText(chunk);
    if (this.trailingCR) {
      text = `\r${text}`;
      this.trailingCR = false;
    }
    if (text.endsWith("\r")) {
      this.trailingCR = true;
      text = text.slice(0, -1);
    }
    if (!text) {
      return [];
    }
    const trailingNewline = LineDecoder.NEWLINE_CHARS.has(text[text.length - 1] || "");
    let lines = text.split(LineDecoder.NEWLINE_REGEXP);
    if (lines.length === 1 && !trailingNewline) {
      this.buffer.push(lines[0]);
      return [];
    }
    if (this.buffer.length > 0) {
      lines = [this.buffer.join("") + lines[0], ...lines.slice(1)];
      this.buffer = [];
    }
    if (!trailingNewline) {
      this.buffer = [lines.pop() || ""];
    }
    return lines;
  }
  decodeText(bytes) {
    if (bytes == null) {
      return "";
    }
    if (typeof bytes === "string") {
      return bytes;
    }
    if (typeof TextDecoder !== "undefined") {
      const view = bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : bytes;
      if (!this.textDecoder) {
        this.textDecoder = new TextDecoder("utf8");
      }
      return this.textDecoder.decode(view, { stream: true });
    }
    if (typeof Buffer !== "undefined") {
      return Buffer.from(bytes).toString();
    }
    throw new Error("Unexpected: neither Buffer nor TextDecoder are available as globals. Please report this error.");
  }
  flush() {
    if (!this.buffer.length && !this.trailingCR) {
      return [];
    }
    const lines = [this.buffer.join("")];
    this.buffer = [];
    this.trailingCR = false;
    return lines;
  }
}
function fixOpenAICompatibleOptions(options) {
  options = options || {};
  options.streamBuilder = options.streamBuilder || function(r, c) {
    return new Stream(r, c);
  };
  options.contentExtractor = options.contentExtractor || function(d) {
    return d?.choices?.at(0)?.delta?.content;
  };
  options.activityExtractor = options.activityExtractor || function(d) {
    const choice = d?.choices?.at(0);
    return !!(choice?.delta?.content || choice?.delta?.reasoning_content || choice?.delta?.reasoning || choice?.finish_reason);
  };
  options.finishReasonExtractor = options.finishReasonExtractor || function(d) {
    return d?.choices?.at(0)?.finish_reason || null;
  };
  options.fullContentExtractor = options.fullContentExtractor || function(d) {
    return d.choices?.at(0)?.message.content;
  };
  options.errorExtractor = options.errorExtractor || function(d) {
    return d.error?.message;
  };
  return options;
}
function isJsonResponse(resp) {
  const contentType = resp.headers.get("content-type");
  return contentType?.toLowerCase().includes("application/json") ?? false;
}
function isEventStreamResponse(resp) {
  const types = ["application/stream+json", "text/event-stream"];
  const content = resp.headers.get("content-type")?.toLowerCase() || "";
  for (const type of types) {
    if (content.includes(type)) {
      return true;
    }
  }
  return false;
}
const WEBHOOK_LLM_DEADLINE_MS = 4e4;
const POLLING_LLM_DEADLINE_MS = 12e4;
function getChatCompletionTimeoutBudgetMs() {
  const deadlineCap = ENV.IS_POLLING_MODE ? POLLING_LLM_DEADLINE_MS : WEBHOOK_LLM_DEADLINE_MS;
  if (ENV.CHAT_COMPLETE_API_TIMEOUT <= 0) {
    return deadlineCap;
  }
  return Math.max(1e3, Math.min(ENV.CHAT_COMPLETE_API_TIMEOUT * 1e3, deadlineCap));
}
function getChatCompletionDeadlineMs(requestStartedAt = Date.now()) {
  return requestStartedAt + getChatCompletionTimeoutBudgetMs();
}
function remainingDeadlineMs(deadlineMs) {
  return Math.max(0, deadlineMs - Date.now());
}
function getTextFirstContentTimeoutMs() {
  return Math.max(0, ENV.CHAT_FIRST_TOKEN_TIMEOUT * 1e3);
}
function getStreamIdleTimeoutMs() {
  return Math.max(0, ENV.CHAT_STREAM_IDLE_TIMEOUT * 1e3);
}
class FirstTokenTimeoutError extends Error {
  constructor(message = "first content timeout") {
    super(message);
    this.name = "FirstTokenTimeoutError";
  }
}
class StreamIdleTimeoutError extends Error {
  partialResponse;
  partialText;
  constructor(partialText = "") {
    super("LLM stream idle timeout");
    this.name = "StreamIdleTimeoutError";
    this.partialText = partialText;
    this.partialResponse = !!partialText;
  }
}
class IncompleteStreamError extends Error {
  partialResponse;
  partialText;
  constructor(message, partialResponse, partialText = "") {
    super(message);
    this.name = "IncompleteStreamError";
    this.partialResponse = partialResponse;
    this.partialText = partialText;
  }
}
class CompletionLengthError extends Error {
  partialResponse = true;
  partialText;
  constructor(partialText) {
    super("LLM response reached the model token limit and may be incomplete");
    this.name = "CompletionLengthError";
    this.partialText = partialText;
  }
}
function createStreamUpdateState() {
  return {
    contentFull: "",
    lengthDelta: 0,
    updateStep: 50,
    lastUpdateTime: Date.now()
  };
}
async function appendStreamUpdate(state, textPart, onStream) {
  state.lengthDelta += textPart.length;
  state.contentFull += textPart;
  if (state.lengthDelta <= state.updateStep) {
    return;
  }
  if (ENV.TELEGRAM_MIN_STREAM_INTERVAL > 0) {
    const delta = Date.now() - state.lastUpdateTime;
    if (delta < ENV.TELEGRAM_MIN_STREAM_INTERVAL) {
      return;
    }
    state.lastUpdateTime = Date.now();
  }
  state.lengthDelta = 0;
  state.updateStep += 20;
  await onStream?.(`${state.contentFull}
...`);
}
async function streamHandler(stream, contentExtractor, onStream, onActivity) {
  const updateState = createStreamUpdateState();
  for await (const part of stream) {
    onActivity?.(part);
    const textPart = contentExtractor(part);
    if (!textPart) {
      continue;
    }
    await appendStreamUpdate(updateState, textPart, onStream);
  }
  return updateState.contentFull;
}
async function mapResponseToAnswer(resp, controller, options, onStream, onActivity) {
  options = fixOpenAICompatibleOptions(options || null);
  if (onStream && resp.ok && isEventStreamResponse(resp)) {
    const stream = options.streamBuilder?.(resp, controller || new AbortController());
    if (!stream) {
      throw new Error("Stream builder error");
    }
    return streamHandler(stream, options.contentExtractor, onStream, onActivity);
  }
  if (!isJsonResponse(resp)) {
    throw new Error(resp.statusText);
  }
  const result = await resp.json();
  if (!result) {
    throw new Error("Empty response");
  }
  if (options.errorExtractor?.(result)) {
    throw new Error(options.errorExtractor?.(result) || "Unknown error");
  }
  const answer = options.fullContentExtractor?.(result) || "";
  const finishReason = options.finishReasonExtractor?.(result);
  if (finishReason === "length") {
    throw new CompletionLengthError(answer);
  }
  if (finishReason && finishReason !== "stop") {
    throw new IncompleteStreamError(`LLM response stopped with finish reason: ${finishReason}`, !!answer, answer);
  }
  return answer;
}
async function requestChatCompletionsOnce(url, header, body, onStream, options, requestOptions) {
  const controller = new AbortController();
  const { signal } = controller;
  const effectiveOptions = fixOpenAICompatibleOptions({});
  const firstContentTimeoutMs = requestOptions.firstContentTimeoutMs ?? getTextFirstContentTimeoutMs();
  const idleTimeoutMs = requestOptions.idleTimeoutMs ?? getStreamIdleTimeoutMs();
  const deadlineMs = requestOptions.deadlineMs || 0;
  let abortReason = null;
  let streamStarted = false;
  let finishReason = null;
  let streamStatus = null;
  let deadlineTimer = null;
  let activityTimer = null;
  const originalStreamBuilder = effectiveOptions.streamBuilder;
  effectiveOptions.streamBuilder = (resp, streamController) => {
    const stream = originalStreamBuilder(resp, streamController);
    streamStatus = stream.status;
    return stream;
  };
  const abort = (reason) => {
    if (!signal.aborted) {
      abortReason = reason;
      controller.abort();
    }
  };
  const resetActivityTimer = (timeoutMs, reason) => {
    if (activityTimer) {
      clearTimeout(activityTimer);
      activityTimer = null;
    }
    const effectiveTimeoutMs = deadlineMs > 0 ? Math.min(timeoutMs, remainingDeadlineMs(deadlineMs)) : timeoutMs;
    if (effectiveTimeoutMs > 0) {
      const effectiveReason = deadlineMs > 0 && effectiveTimeoutMs < timeoutMs ? "deadline" : reason;
      activityTimer = setTimeout(() => abort(effectiveReason), effectiveTimeoutMs);
    }
  };
  if (deadlineMs > 0) {
    const remainingMs = deadlineMs - Date.now();
    if (remainingMs <= 0) {
      throw new Error("LLM request exceeded the synchronous webhook deadline");
    }
    deadlineTimer = setTimeout(() => abort("deadline"), remainingMs);
  }
  if (onStream && firstContentTimeoutMs > 0) {
    resetActivityTimer(firstContentTimeoutMs, "first-content");
  }
  const onActivity = (data) => {
    const reason = effectiveOptions.finishReasonExtractor?.(data);
    if (reason) {
      finishReason = reason;
    }
    if (!effectiveOptions.activityExtractor?.(data)) {
      return;
    }
    streamStarted = true;
    if (reason) {
      resetActivityTimer(0, "idle");
    } else {
      resetActivityTimer(idleTimeoutMs, "idle");
    }
  };
  let partialText = "";
  const trackingContentExtractor = (data) => {
    const text = effectiveOptions.contentExtractor?.(data) || null;
    if (text) {
      partialText += text;
    }
    return text;
  };
  const mappingOptions = {
    ...effectiveOptions,
    contentExtractor: trackingContentExtractor
  };
  try {
    let resp;
    try {
      resp = await fetch(url, {
        method: "POST",
        headers: header,
        body: JSON.stringify(body),
        signal
      });
    } catch (e) {
      if (abortReason === "first-content") {
        throw new FirstTokenTimeoutError();
      }
      if (abortReason === "idle") {
        throw new StreamIdleTimeoutError(partialText);
      }
      if (abortReason === "deadline") {
        throw new IncompleteStreamError("LLM request exceeded the synchronous webhook deadline", !!partialText, partialText);
      }
      throw e;
    }
    if (!resp.ok) {
      const bodyText = await resp.text().catch(() => "");
      if (abortReason === "first-content") {
        throw new FirstTokenTimeoutError();
      }
      if (abortReason === "deadline") {
        throw new IncompleteStreamError("LLM request exceeded the synchronous webhook deadline", false);
      }
      const err = new Error(`LLM API ${resp.status}: ${bodyText.slice(0, 200)}`);
      err.statusCode = resp.status;
      throw err;
    }
    let answer = "";
    try {
      const mappedAnswer = await mapResponseToAnswer(resp, controller, mappingOptions, onStream, onActivity);
      answer = onStream && isEventStreamResponse(resp) ? partialText : mappedAnswer;
    } catch (e) {
      answer = partialText;
      if (abortReason === "first-content") {
        throw new FirstTokenTimeoutError();
      }
      if (abortReason === "idle") {
        throw new StreamIdleTimeoutError(answer);
      }
      if (abortReason === "deadline") {
        throw new IncompleteStreamError("LLM request exceeded the synchronous webhook deadline", !!answer || streamStarted, answer);
      }
      if (answer || streamStarted) {
        const message = e instanceof Error ? `LLM stream interrupted: ${e.message}` : "LLM stream interrupted";
        throw new IncompleteStreamError(message, true, answer);
      }
      throw e;
    }
    if (abortReason === "first-content") {
      throw new FirstTokenTimeoutError();
    }
    if (abortReason === "idle") {
      throw new StreamIdleTimeoutError(answer);
    }
    if (abortReason === "deadline") {
      throw new IncompleteStreamError("LLM request exceeded the synchronous webhook deadline", !!answer || streamStarted, answer);
    }
    if (onStream && isEventStreamResponse(resp)) {
      const completedStreamStatus = streamStatus;
      if (completedStreamStatus?.finishReason && !finishReason) {
        finishReason = completedStreamStatus.finishReason;
      }
      if (finishReason === "length") {
        throw new CompletionLengthError(answer);
      }
      if (finishReason && finishReason !== "stop") {
        throw new IncompleteStreamError(`LLM response stopped with finish reason: ${finishReason}`, !!answer, answer);
      }
      if (finishReason === "stop" || completedStreamStatus?.done) {
        if (!answer.trim()) {
          throw new Error("LLM returned an empty response");
        }
      } else {
        throw new IncompleteStreamError("LLM stream ended before a completion marker", !!answer, answer);
      }
    }
    if (activityTimer) {
      clearTimeout(activityTimer);
      activityTimer = null;
    }
    if (!answer.trim()) {
      throw new Error("LLM returned an empty response");
    }
    return answer;
  } finally {
    if (deadlineTimer) {
      clearTimeout(deadlineTimer);
    }
    if (activityTimer) {
      clearTimeout(activityTimer);
    }
  }
}
function isRetryableError(e) {
  if (e instanceof FirstTokenTimeoutError || e instanceof StreamIdleTimeoutError || e instanceof IncompleteStreamError || e instanceof CompletionLengthError || e?.partialResponse) {
    return false;
  }
  if (e instanceof Error) {
    const msg = e.message.toLowerCase();
    if (e.name === "AbortError" || msg.includes("aborted")) {
      return true;
    }
    if (msg.includes("fetch") || msg.includes("network") || msg.includes("timeout")) {
      return true;
    }
    const statusCode = e.statusCode;
    if (statusCode && statusCode >= 500 && statusCode < 600) {
      return true;
    }
  }
  return false;
}
async function requestChatCompletions(url, header, body, onStream, options, requestOptions = {}) {
  const maxRetries = requestOptions.retry === false ? 0 : 1;
  const deadlineMs = requestOptions.deadlineMs || Date.now() + getChatCompletionTimeoutBudgetMs();
  let lastError = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const remainingTimeoutMs = deadlineMs - Date.now();
    if (remainingTimeoutMs <= 0) {
      throw lastError || new Error("LLM request exceeded the synchronous webhook deadline");
    }
    try {
      const result = await requestChatCompletionsOnce(url, header, body, onStream, options, {
        ...requestOptions,
        deadlineMs,
        firstContentTimeoutMs: Math.min(requestOptions.firstContentTimeoutMs ?? getTextFirstContentTimeoutMs(), remainingTimeoutMs)
      });
      if (attempt > 0) {
        debugLog(`[diag] requestChatCompletions: 第${attempt + 1}次成功`);
      }
      return result;
    } catch (e) {
      lastError = e;
      if (attempt >= maxRetries || !isRetryableError(e)) {
        if (isRetryableError(e) && attempt >= maxRetries) {
          console.error(`[diag] requestChatCompletions: 重试${maxRetries}次后仍失败:`, e.message);
        }
        throw e;
      }
      const retryDelayMs = 1e3;
      const remainingBeforeRetry = deadlineMs - Date.now();
      const minimumAttemptWindowMs = Math.min(requestOptions.firstContentTimeoutMs ?? getTextFirstContentTimeoutMs(), 5e3);
      if (remainingBeforeRetry <= retryDelayMs + minimumAttemptWindowMs) {
        throw e;
      }
      debugLog(`[diag] requestChatCompletions: 第${attempt + 1}次失败(可重试): ${e.message}, 1秒后重试...`);
      await new Promise((resolve) => setTimeout(resolve, retryDelayMs));
    }
  }
  throw lastError;
}
function createImageDiagCounter() {
  return {
    current: { ok: 0, failed: 0 },
    history: { ok: 0, failed: 0 }
  };
}
function recordImageRender(counter, report) {
  const target = report.source === "current" ? counter.current : counter.history;
  if (report.ok) {
    target.ok += 1;
  } else {
    target.failed += 1;
  }
}
function buildImageNotices(counter, extractFailed = 0) {
  const notices = [];
  if (extractFailed > 0) {
    notices.push(`⚠️ 有 ${extractFailed} 张图片未能从 Telegram 取到, 模型没有看到这些图片(可尝试重新发送图片)。`);
  }
  if (counter.current.failed > 0) {
    notices.push(`⚠️ 本条消息中的 ${counter.current.failed} 张图片加载失败, 模型没有看到这些图片(可尝试重新发送图片)。`);
  }
  if (counter.history.failed > 0) {
    notices.push(`⚠️ 历史中的 ${counter.history.failed} 张图片加载失败, 模型可能已经无法查看此前发过的图片。`);
  }
  return notices;
}
function extractTextContent(history) {
  if (typeof history.content === "string") {
    return history.content;
  }
  if (Array.isArray(history.content)) {
    return history.content.map((item) => {
      if (item.type === "text") {
        return item.text;
      }
      return "";
    }).join("");
  }
  return "";
}
function extractImageContent(imageData) {
  if (imageData instanceof URL) {
    return { url: imageData.href };
  }
  if (typeof imageData === "string") {
    if (imageData.startsWith("http")) {
      return { url: imageData };
    } else {
      return { base64: imageData };
    }
  }
  if (typeof Buffer !== "undefined") {
    if (imageData instanceof Uint8Array) {
      return { base64: Buffer.from(imageData).toString("base64") };
    }
    if (Buffer.isBuffer(imageData)) {
      return { base64: Buffer.from(imageData).toString("base64") };
    }
  }
  return {};
}
async function convertStringToResponseMessages(input) {
  const text = typeof input === "string" ? input : await input;
  return {
    text,
    responses: [{ role: "assistant", content: text }]
  };
}
async function loadModelsList(raw, remoteLoader) {
  if (!raw) {
    return [];
  }
  if (raw.startsWith("[") && raw.endsWith("]")) {
    try {
      return JSON.parse(raw);
    } catch (e) {
      console.error(e);
      return [];
    }
  }
  if (raw.startsWith("http") && remoteLoader) {
    return await remoteLoader(raw);
  }
  return [raw];
}
function bearerHeader(token, stream) {
  const res = {
    "Authorization": `Bearer ${token}`,
    "Content-Type": "application/json"
  };
  return res;
}
function getAgentUserConfigFieldName(fieldName) {
  return fieldName;
}
class Cache {
  maxItems;
  maxAge;
  cache;
  constructor() {
    this.maxItems = 10;
    this.maxAge = 1e3 * 60 * 60;
    this.cache = {};
    this.set = this.set.bind(this);
    this.get = this.get.bind(this);
  }
  set(key, value) {
    this.trim();
    this.cache[key] = {
      value,
      time: Date.now()
    };
  }
  get(key) {
    this.trim();
    return this.cache[key]?.value;
  }
  trim() {
    let keys = Object.keys(this.cache);
    for (const key of keys) {
      if (Date.now() - this.cache[key].time > this.maxAge) {
        delete this.cache[key];
      }
    }
    keys = Object.keys(this.cache);
    if (keys.length > this.maxItems) {
      keys.sort((a, b) => this.cache[a].time - this.cache[b].time);
      for (let i = 0; i < keys.length - this.maxItems; i++) {
        delete this.cache[keys[i]];
      }
    }
  }
}
const IMAGE_CACHE = new Cache();
async function fetchImage(url) {
  const cache = IMAGE_CACHE.get(url);
  if (cache) {
    return cache;
  }
  const IMAGE_FETCH_TIMEOUT = 1e4;
  const controller = new AbortController();
  const timeoutID = setTimeout(() => controller.abort(), IMAGE_FETCH_TIMEOUT);
  try {
    const resp = await fetch(url, { signal: controller.signal });
    if (!resp.ok) {
      throw new Error(`fetch image failed: ${resp.status}`);
    }
    const blob = await resp.blob();
    IMAGE_CACHE.set(url, blob);
    return blob;
  } catch (e) {
    if (controller.signal.aborted) {
      throw new Error("fetch image timeout");
    }
    throw e;
  } finally {
    clearTimeout(timeoutID);
  }
}
async function urlToBase64String(url) {
  if (typeof Buffer !== "undefined") {
    return fetchImage(url).then((blob) => blob.arrayBuffer()).then((buffer) => Buffer.from(buffer).toString("base64"));
  } else {
    const buffer = await fetchImage(url).then((blob) => blob.arrayBuffer());
    return base64Encode(new Uint8Array(buffer));
  }
}
function base64Encode(bytes) {
  const CHUNK_SIZE = 32768;
  let binary = "";
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    const chunk = bytes.subarray(i, Math.min(i + CHUNK_SIZE, bytes.length));
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}
function getImageFormatFromBase64(base64String) {
  const firstChar = base64String.charAt(0);
  switch (firstChar) {
    case "/":
      return "jpeg";
    case "i":
      return "png";
    case "U":
      return "webp";
    default:
      throw new Error("Unsupported image format");
  }
}
async function imageToBase64String(url) {
  const base64String = await urlToBase64String(url);
  const format = getImageFormatFromBase64(base64String);
  return {
    data: base64String,
    format: `image/${format}`
  };
}
function renderBase64DataURI(params) {
  return `data:${params.format};base64,${params.data}`;
}
var ImageSupportFormat =  ((ImageSupportFormat2) => {
  ImageSupportFormat2["URL"] = "url";
  ImageSupportFormat2["BASE64"] = "base64";
  return ImageSupportFormat2;
})(ImageSupportFormat || {});
async function renderOpenAIMessage(item, supportImage, onImageRender, isCurrent = false) {
  const res = {
    role: item.role,
    content: item.content
  };
  if (Array.isArray(item.content)) {
    const contents = [];
    for (const content of item.content) {
      switch (content.type) {
        case "text":
          contents.push({ type: "text", text: content.text });
          break;
        case "image":
          if (supportImage) {
            const isSupportURL = supportImage.includes("url" );
            const isSupportBase64 = supportImage.includes("base64" );
            const data = extractImageContent(content.image);
            if (data.url) {
              if (ENV.TELEGRAM_IMAGE_TRANSFER_MODE === "base64" && isSupportBase64) {
                try {
                  contents.push(await imageToBase64String(data.url).then((data2) => {
                    return { type: "image_url", image_url: { url: renderBase64DataURI(data2) } };
                  }));
                  onImageRender?.({ source: isCurrent ? "current" : "history", ok: true, url: shortImageUrl(data.url) });
                } catch (e) {
                  console.error("renderOpenAIMessage: skip image due to fetch failure", e);
                  onImageRender?.({
                    source: isCurrent ? "current" : "history",
                    ok: false,
                    error: e instanceof Error ? e.message : String(e),
                    url: shortImageUrl(data.url)
                  });
                }
              } else if (isSupportURL) {
                contents.push({ type: "image_url", image_url: { url: data.url } });
                onImageRender?.({ source: isCurrent ? "current" : "history", ok: true, url: shortImageUrl(data.url) });
              }
            } else if (data.base64 && isSupportBase64) {
              contents.push({ type: "image_base64", image_base64: { base64: data.base64 } });
              onImageRender?.({ source: isCurrent ? "current" : "history", ok: true });
            }
          }
          break;
      }
    }
    res.content = contents;
  }
  return res;
}
function shortImageUrl(url) {
  return url.replace(/(bot)[^/]+/, "$1***");
}
async function renderOpenAIMessages(prompt, items, supportImage, onImageRender, currentMessageCount = 1) {
  const currentStart = Math.max(0, items.length - currentMessageCount);
  const messages = await Promise.all(items.map((item, index) => renderOpenAIMessage(item, supportImage, onImageRender, index >= currentStart)));
  if (prompt) {
    if (ENV.SYSTEM_PROMPT_MODE === "prepend") {
      prependPromptToLastUserMessage(messages, prompt);
    } else {
      if (messages.length > 0 && messages[0].role === "system") {
        messages.shift();
      }
      messages.unshift({ role: "system", content: prompt });
    }
  }
  return messages;
}
function prependPromptToLastUserMessage(messages, prompt) {
  for (let i = messages.length - 1; i >= 0; i--) {
    const message = messages[i];
    if (message.role !== "user") {
      continue;
    }
    if (typeof message.content === "string") {
      message.content = `${prompt}

${message.content}`;
    } else if (Array.isArray(message.content)) {
      const textPart = message.content.find((part) => part.type === "text");
      if (textPart) {
        textPart.text = `${prompt}

${textPart.text}`;
      } else {
        message.content.unshift({ type: "text", text: prompt });
      }
    }
    return;
  }
}
function loadOpenAIModelList(list, base, headers) {
  if (list === "") {
    list = `${base}/models`;
  }
  return loadModelsList(list, async (url) => {
    const data = await fetch(url, { headers }).then((res) => res.json());
    return data.data?.map((model) => model.id) || [];
  });
}
function openAIApiKey(context) {
  const length = context.OPENAI_API_KEY.length;
  return context.OPENAI_API_KEY[Math.floor(Math.random() * length)];
}
function messagesHasImage(renderedMessages) {
  return renderedMessages.some((m) => Array.isArray(m.content) && m.content.some((c) => c.type === "image_url" || c.type === "image_base64"));
}
function detectImageMime(base64) {
  switch (base64.charAt(0)) {
    case "/":
      return "image/jpeg";
    case "i":
      return "image/png";
    case "U":
      return "image/webp";
    default:
      return "image/jpeg";
  }
}
function imageResultFromResponse(resp) {
  const item = resp?.data?.at(0);
  if (typeof item?.b64_json === "string" && item.b64_json.length > 0) {
    const binary = atob(item.b64_json);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: detectImageMime(item.b64_json) });
  }
  if (typeof item?.url === "string" && item.url.length > 0 && !item.url.startsWith("data:")) {
    return item.url;
  }
  throw new Error("Image API returned neither b64_json nor a usable url");
}
class OpenAI {
  name = "openai";
  modelKey = getAgentUserConfigFieldName("OPENAI_CHAT_MODEL");
  enable = (ctx) => ctx.OPENAI_API_KEY.length > 0;
  model = (ctx) => ctx.OPENAI_CHAT_MODEL;
  modelList = (ctx) => loadOpenAIModelList(ctx.OPENAI_CHAT_MODELS_LIST, ctx.OPENAI_API_BASE, bearerHeader(openAIApiKey(ctx)));
  request = async (params, context, onStream) => {
    const { prompt, messages } = params;
    const deadlineMs = params.deadlineMs || getChatCompletionDeadlineMs();
    if (deadlineMs <= Date.now()) {
      throw new Error("LLM request exceeded the synchronous webhook deadline");
    }
    const url = `${context.OPENAI_API_BASE}/chat/completions`;
    const header = bearerHeader(openAIApiKey(context));
    debugLog("[diag] OpenAI 消息渲染开始:", {
      messageCount: messages.length
    });
    const renderedMessages = await renderOpenAIMessages(prompt, messages, [ImageSupportFormat.URL, ImageSupportFormat.BASE64], params.onImageRender, params.currentMessageCount);
    const hasImage = messagesHasImage(renderedMessages);
    if (deadlineMs <= Date.now()) {
      throw new Error("LLM request exceeded the synchronous webhook deadline");
    }
    const imageMode = hasImage ? params.imageMode || "image" : "none";
    const firstContentTimeoutMs = getTextFirstContentTimeoutMs();
    debugLog("[diag] OpenAI 请求准备:", {
      imageMode,
      firstContentTimeoutMs,
      remainingBudgetMs: Math.max(0, deadlineMs - Date.now())
    });
    const body = {
      ...context.OPENAI_API_EXTRA_PARAMS || {},
      model: context.OPENAI_CHAT_MODEL,
      stream: onStream != null,
      messages: renderedMessages
    };
    const requestOptions = {
      deadlineMs,
      firstContentTimeoutMs,
      idleTimeoutMs: getStreamIdleTimeoutMs(),
      retry: !hasImage
    };
    const text = await requestChatCompletions(url, header, body, onStream, null, requestOptions);
    return convertStringToResponseMessages(text);
  };
}
class Dalle {
  name = "openai";
  modelKey = getAgentUserConfigFieldName("IMAGE_MODEL");
  enable = (ctx) => !!ctx.IMAGE_API_BASE && !!ctx.IMAGE_API_KEY;
  model = (ctx) => ctx.IMAGE_MODEL;
  modelList = (ctx) => loadOpenAIModelList(ctx.IMAGE_MODELS_LIST, ctx.IMAGE_API_BASE, bearerHeader(ctx.IMAGE_API_KEY));
  request = async (prompt, context, inputImage) => {
    const baseUrl = context.IMAGE_API_BASE.replace(/\/+$/, "");
    const header = bearerHeader(context.IMAGE_API_KEY);
    let url;
    let body;
    const inputImages = inputImage ? (Array.isArray(inputImage) ? inputImage : [inputImage]).filter(Boolean) : [];
    if (inputImages.length > 0) {
      url = `${baseUrl}/images/edits`;
      delete header["Content-Type"];
      const form = new FormData();
      const field = inputImages.length > 1 ? "image[]" : "image";
      inputImages.forEach((image, index) => {
        const ext = { "image/png": "png", "image/webp": "webp" }[image.type] || "jpg";
        form.append(field, image, `image${inputImages.length > 1 ? index : ""}.${ext}`);
      });
      form.append("prompt", prompt);
      form.append("n", "1");
      if (context.IMAGE_MODEL) {
        form.append("model", context.IMAGE_MODEL);
      }
      if (context.IMAGE_SIZE) {
        form.append("size", context.IMAGE_SIZE);
      }
      body = form;
    } else {
      url = `${baseUrl}/images/generations`;
      body = JSON.stringify({
        prompt,
        n: 1,
        size: context.IMAGE_SIZE,
        model: context.IMAGE_MODEL
      });
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), getChatCompletionDeadlineMs() - Date.now());
    let response;
    let responseText;
    try {
      response = await fetch(url, { method: "POST", headers: header, body, signal: controller.signal });
      responseText = await response.text();
    } catch (e) {
      if (controller.signal.aborted)
        throw new Error("Image API request timeout");
      throw e;
    } finally {
      clearTimeout(timeout);
    }
    let resp;
    try {
      resp = JSON.parse(responseText);
    } catch {
      throw new Error(`Image API error: HTTP ${response.status} (non-JSON response)`);
    }
    if (!response.ok) {
      throw new Error(resp.error?.message || `Image API error: HTTP ${response.status}`);
    }
    if (resp.error?.message) {
      throw new Error(resp.error.message);
    }
    return imageResultFromResponse(resp);
  };
}
const CHAT_AGENTS = [
  new OpenAI()
];
function loadChatLLM(context) {
  for (const llm of CHAT_AGENTS) {
    if (llm.name === context.AI_PROVIDER) {
      return llm;
    }
  }
  for (const llm of CHAT_AGENTS) {
    if (llm.enable(context)) {
      return llm;
    }
  }
  return null;
}
const IMAGE_AGENTS = [
  new Dalle()
];
function loadImageGen(context) {
  for (const imgGen of IMAGE_AGENTS) {
    if (imgGen.name === context.AI_IMAGE_PROVIDER) {
      return imgGen;
    }
  }
  for (const imgGen of IMAGE_AGENTS) {
    if (imgGen.enable(context)) {
      return imgGen;
    }
  }
  return null;
}
function isWorkersKV(database) {
  return !database.listKeys && typeof database.list === "function";
}
async function listStorageKeys(database, prefix) {
  if (database.listKeys) {
    return (await database.listKeys(prefix)).filter((key) => key.startsWith(prefix)).sort();
  }
  if (!isWorkersKV(database)) {
    throw new Error("The store does not support listing keys");
  }
  const keys = [];
  let cursor;
  while (true) {
    const page = await database.list({ prefix, cursor });
    keys.push(...page.keys.map((key) => key.name));
    if (page.list_complete)
      return keys.sort();
    if (!page.cursor || page.cursor === cursor)
      throw new Error("Invalid storage list cursor");
    cursor = page.cursor;
  }
}
async function readStorageValues(database, keys) {
  const values = [];
  for (let i = 0; i < keys.length; i += 100) {
    const batch = keys.slice(i, i + 100);
    values.push(...isWorkersKV(database) ? await database.get(batch).then((result) => batch.map((key) => result.get(key))) : await Promise.all(batch.map((key) => database.get(key))));
  }
  return values;
}
const CLEANUP_LIMIT = 8;
function historyPrefix(key) {
  return `chat-turns:${key}/`;
}
function orderAt(time, messageId = 0) {
  return `${String(time).padStart(13, "0")}-${String(messageId).padStart(16, "0")}`;
}
function recordOrder(key) {
  return key.split("/").at(-2);
}
function recordTime(key, boundary) {
  return key && recordOrder(key) > boundary ? Number(recordOrder(key).split("-", 1)[0]) : 0;
}
function recordKey(prefix, order) {
  return `${prefix}${order}/${crypto.randomUUID()}`;
}
function parseMessages(raw) {
  try {
    const items = typeof raw === "string" ? JSON.parse(raw) : raw;
    return Array.isArray(items) ? items : [];
  } catch (e) {
    console.error("[history] 无法读取问答记录:", e);
    return [];
  }
}
async function readTurns(database, keys) {
  return (await readStorageValues(database, keys)).flatMap(parseMessages);
}
function trimHistory(items, limit) {
  if (!limit) {
    return items;
  }
  const tail = items.slice(-limit);
  if (ENV.MAX_TOKEN_LENGTH > 0) {
    let length = 0;
    for (let i = tail.length - 1; i >= 0; i--) {
      length += extractTextContent(tail[i]).length;
      if (length > ENV.MAX_TOKEN_LENGTH) {
        return tail.slice(i + 1);
      }
    }
  }
  return tail;
}
async function cleanKeys(database, keys) {
  const results = await Promise.allSettled([...new Set(keys)].slice(0, CLEANUP_LIMIT).map((key) => database.delete(key)));
  const failed = results.find((result) => result.status === "rejected");
  if (failed) {
    console.error("[history] 清理旧记录失败:", failed.reason);
  }
}
async function resetChatHistory(key, startedAt = Date.now(), messageId) {
  const database = ENV.DATABASE;
  const prefix = historyPrefix(key);
  const boundary = orderAt(startedAt, messageId);
  const marker = recordKey(`${prefix}reset/`, boundary);
  await database.put(marker, "");
  await cleanKeys(database, [key, `last_active:${key}`]);
  try {
    const keys = await listStorageKeys(database, prefix);
    await cleanKeys(database, keys.filter((k) => !k.startsWith(`${prefix}reset/`) && recordOrder(k) <= boundary));
  } catch (e) {
    console.error("[history] 清理旧会话失败:", e);
  }
}
function emptySession() {
  return { items: [], append: async () => {
  } };
}
async function openHistorySession(key, chatType, startedAt = Date.now(), messageId) {
  const database = ENV.DATABASE;
  const prefix = historyPrefix(key);
  const resetPrefix = `${prefix}reset/`;
  const activityPrefix = `${prefix}active/`;
  const turnPrefix = `${prefix}turn/`;
  const position = orderAt(startedAt, messageId);
  const isGroup = chatType === "group" || chatType === "supergroup";
  const idleMs = (isGroup ? ENV.SESSION_IDLE_TIMEOUT : ENV.SESSION_IDLE_TIMEOUT_PRIVATE) * 1e3;
  const limit = ENV.AUTO_TRIM_HISTORY && ENV.MAX_HISTORY_LENGTH > 0 ? ENV.MAX_HISTORY_LENGTH : void 0;
  const legacyActiveKey = `last_active:${key}`;
  try {
    const keys = await listStorageKeys(database, prefix);
    const newestReset = keys.findLast((k) => k.startsWith(resetPrefix));
    let boundary = newestReset ? recordOrder(newestReset) : "";
    if (position <= boundary) {
      return emptySession();
    }
    const turns = keys.filter((k) => k.startsWith(turnPrefix));
    const activity = keys.filter((k) => k.startsWith(activityPrefix));
    const [legacyRaw, legacyActive] = boundary ? [null, null] : await Promise.all([
      database.get(key),
      idleMs > 0 ? database.get(legacyActiveKey) : null
    ]);
    const legacy = parseMessages(legacyRaw);
    const lastActive = Math.max(Number(legacyActive) * 1e3 || 0, recordTime(turns.at(-1), boundary), recordTime(activity.at(-1), boundary));
    const obsolete = [];
    if (idleMs > 0 && (lastActive ? startedAt - lastActive > idleMs : legacy.length > 0)) {
      boundary = orderAt(lastActive ? Math.ceil(lastActive + idleMs) : 0, Number.MAX_SAFE_INTEGER);
      await database.put(recordKey(resetPrefix, boundary), "");
      if (legacyRaw != null) {
        obsolete.push(key, legacyActiveKey);
      }
    }
    const activeTurns = turns.filter((k) => recordOrder(k) > boundary);
    const skip = limit ? Math.max(0, activeTurns.length - limit) : 0;
    const recent = activeTurns.slice(skip);
    obsolete.push(...keys.filter((k) => !k.startsWith(resetPrefix) && recordOrder(k) <= boundary), ...activeTurns.slice(0, skip));
    if (idleMs > 0) {
      const activeKey = recordKey(activityPrefix, position);
      try {
        await database.put(activeKey, "");
        obsolete.push(...[...activity.filter((k) => recordOrder(k) > boundary), activeKey].sort().slice(0, -1));
      } catch (e) {
        console.error("[history] 记录会话活动失败:", e);
      }
    }
    const [items] = await Promise.all([
      readTurns(database, recent),
      cleanKeys(database, obsolete)
    ]);
    const turnKey = recordKey(turnPrefix, position);
    return {
      items: trimHistory([...boundary ? [] : legacy, ...items], limit),
      append: async (messages) => {
        const latestReset = (await listStorageKeys(database, resetPrefix)).at(-1);
        if (!latestReset || position > recordOrder(latestReset)) {
          await database.put(turnKey, JSON.stringify(messages));
        }
      }
    };
  } catch (e) {
    console.error("[history] 打开会话失败:", e);
    return emptySession();
  }
}
function selectReplyHistory(history, messageId) {
  const turns = [];
  let targetId = messageId;
  let limit = history.length;
  while (targetId !== void 0) {
    let start = limit - 1;
    for (; start >= 0; start--) {
      const item = history[start];
      if (item?.role === "user" && Array.isArray(item.replyLink?.messageIds) && item.replyLink.messageIds.includes(targetId)) {
        break;
      }
    }
    if (start < 0) {
      break;
    }
    let end = start + 1;
    while (end < limit && (history[end]?.role === "assistant" || history[end]?.role === "tool")) {
      end++;
    }
    if (end === start + 1) {
      break;
    }
    turns.push(history.slice(start, end));
    targetId = history[start].replyLink?.parentId;
    limit = start;
  }
  return turns.reverse().flat();
}
function appendContext(message, text) {
  if (typeof message.content === "string") {
    return { ...message, content: message.content ? `${message.content}

${text}` : text };
  }
  return { ...message, content: [...message.content, { type: "text", text }] };
}
function replaceHistoryImages(item) {
  const placeholder = ENV.HISTORY_IMAGE_PLACEHOLDER;
  if (!placeholder || item.role !== "user" || !Array.isArray(item.content)) {
    return item;
  }
  const imageCount = item.content.filter((part) => part.type === "image").length;
  if (!imageCount) {
    return item;
  }
  const parts = item.content.filter((part) => part.type !== "image");
  const lastText = parts.findLast((part) => part.type === "text");
  return {
    ...item,
    content: lastText ? parts.map((part) => part === lastText ? { ...lastText, text: lastText.text + ` ${placeholder}`.repeat(imageCount) } : part) : Array.from({ length: imageCount }, () => placeholder).join(" ")
  };
}
async function requestChatTurn(params, context, agent, modifier, onStream, imageMode = "none", imageDiag, { includeSessionHistory = true, inputMessageId, reply } = {}) {
  const historyDisable = ENV.AUTO_TRIM_HISTORY && ENV.MAX_HISTORY_LENGTH <= 0;
  const historyKey = context.SHARE_CONTEXT.chatHistoryKey;
  if (!historyKey) {
    throw new Error("History key not found");
  }
  const session = historyDisable ? { items: [], append: async () => {
  } } : await openHistorySession(historyKey, context.SHARE_CONTEXT.chatType, context.requestStartedAt, inputMessageId);
  let history = session.items.map(replaceHistoryImages);
  if (!params) {
    throw new Error("Message is empty");
  }
  const replyHistory = reply && !historyDisable ? selectReplyHistory(history, reply.messageId) : [];
  const requestHistory = reply ? replyHistory : includeSessionHistory ? history : [];
  const fallback = replyHistory.length === 0 ? reply?.fallback : void 0;
  const userMessage = fallback ? appendContext(params, fallback) : params;
  debugLog("[diag] 聊天上下文:", {
    scope: reply ? "bot_reply" : includeSessionHistory ? "session" : "reference",
    replyMessageId: reply?.messageId,
    historyMessages: requestHistory.length
  });
  const diag = imageDiag ?? createImageDiagCounter();
  const llmParams = {
    prompt: context.USER_CONFIG.SYSTEM_INIT_MESSAGE || void 0,
    messages: [...requestHistory.map(({ role, content }) => ({ role, content })), userMessage],
    imageMode,
    deadlineMs: getChatCompletionDeadlineMs(context.requestStartedAt),
    onImageRender: (report) => recordImageRender(diag, report),
    currentMessageCount: 1
  };
  const { text, responses } = await agent.request(llmParams, context.USER_CONFIG, onStream);
  debugLog("[image] 本轮请求图片统计:", {
    当前消息: diag.current,
    历史消息: diag.history
  });
  const saveHistory = async (messageIds = []) => {
    if (historyDisable) {
      return;
    }
    const editParams = { ...userMessage };
    if (messageIds.length > 0) {
      editParams.replyLink = { messageIds, parentId: replyHistory.length > 0 ? reply?.messageId : void 0 };
    }
    await session.append([replaceHistoryImages(editParams), ...responses]).catch((error) => console.error("[history] 保存问答失败:", error));
  };
  return { text, saveHistory };
}
const TTL = 48 * 3600;
const MAX_REPLY_GROUPS = 1e3;
const prefixOf = (context) => `bot-replies:${context.SHARE_CONTEXT.chatHistoryKey}/`;
const legacyKeyOf = (context) => `bot_reply_group:${context.SHARE_CONTEXT.chatHistoryKey}`;
function normalize(raw) {
  try {
    const value = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(value))
      return [];
    return value.filter(Array.isArray).map((ids) => [...new Set(ids.map(Number).filter((id) => Number.isSafeInteger(id) && id > 0))]).filter((ids) => ids.length);
  } catch {
    return [];
  }
}
async function saveBotReplyGroup(context, messageIds) {
  const ids = normalize([messageIds])[0]?.sort((a, b) => a - b);
  if (!ids?.length)
    return;
  try {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(ids)));
    const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
    const key = `${prefixOf(context)}group/${String(ids[0]).padStart(16, "0")}/${hash}`;
    await ENV.DATABASE.put(key, JSON.stringify([ids]), { expirationTtl: TTL });
  } catch (e) {
    console.error("[reply-group] 保存失败:", e);
  }
}
async function listBotReplyGroups(context) {
  try {
    const database = ENV.DATABASE;
    const prefix = prefixOf(context);
    const keys = await listStorageKeys(database, prefix);
    const gone = new Set(keys.filter((k) => k.startsWith(`${prefix}gone/`)).map((k) => Number(k.split("/").at(-1))));
    const records = keys.filter((k) => k.startsWith(`${prefix}group/`));
    const raw = await readStorageValues(database, records);
    const groups = [...normalize(await database.get(legacyKeyOf(context))), ...raw.flatMap(normalize)];
    const merged = [];
    for (const group of groups) {
      const ids = new Set(group.filter((id) => !gone.has(id)));
      if (!ids.size)
        continue;
      for (let i = merged.length - 1; i >= 0; i--) {
        if (merged[i].some((id) => ids.has(id))) {
          merged[i].forEach((id) => ids.add(id));
          merged.splice(i, 1);
        }
      }
      merged.push([...ids].sort((a, b) => a - b));
    }
    merged.sort((a, b) => a[0] - b[0]);
    const obsolete = records.slice(0, Math.max(0, records.length - MAX_REPLY_GROUPS));
    await Promise.allSettled(obsolete.slice(0, 8).map((k) => database.delete(k)));
    return merged.slice(-MAX_REPLY_GROUPS);
  } catch (e) {
    console.error("[reply-group] 读取失败:", e);
    return [];
  }
}
async function removeBotReplyMessages(context, messageIds) {
  const ids = normalize([messageIds])[0];
  if (!ids?.length)
    return;
  const database = ENV.DATABASE;
  const prefix = prefixOf(context);
  await Promise.all(ids.map((id) => database.put(`${prefix}gone/${id}`, "", { expirationTtl: TTL + 24 * 3600 })));
}
async function deleteTransientMessage(api, chatId, messageId) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const response = await api.deleteMessage({ chat_id: chatId, message_id: messageId });
      const body = await response.json();
      if (response.ok && body.ok)
        return true;
      if (/message (?:to delete )?(?:not found|is not found|can'?t be deleted|cannot be deleted)/i.test(body.description || ""))
        return true;
      const seconds = body.parameters?.retry_after ?? Number(response.headers.get("Retry-After"));
      if (response.status === 429 && seconds > 0 && seconds <= 5 && attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, seconds * 1e3));
        continue;
      }
      console.warn(`[cleanup] 删除 ${messageId} 失败 (${response.status}): ${body.description || ""}`);
      return false;
    } catch (e) {
      console.warn(`[cleanup] 删除 ${messageId} 异常:`, e);
      return false;
    }
  }
  return false;
}
const PENDING_TEXT = "🤖️正在处理中，请稍后...";
const PING_INTERVAL_MS = 4e3;
async function withPending(sender, message, run, options = {}, context) {
  if (options === false) {
    return run();
  }
  const status = new PendingStatus(sender, message, options, context);
  status.begin();
  try {
    return await run();
  } finally {
    await status.stop();
  }
}
class PendingStatus {
  constructor(sender, message, options, context) {
    this.sender = sender;
    this.message = message;
    this.context = context;
    this.text = options.text ?? PENDING_TEXT;
    this.action = options.action ?? "typing";
  }
  text;
  action;
  messageId = null;
  pingTimer = null;
  sending = null;
  stopped = false;
  begin() {
    this.ping();
    this.pingTimer = setInterval(() => this.ping(), PING_INTERVAL_MS);
    this.sending = this.sendPlaceholder();
  }
  ping() {
    try {
      this.sender.api.sendChatAction({
        chat_id: this.sender.context.chat_id,
        action: this.action,
        ...this.message.message_thread_id ? { message_thread_id: this.message.message_thread_id } : {}
      }).catch(() => void 0);
    } catch (e) {
      console.warn("[pending] 输入状态发送失败:", e.message);
    }
  }
  async sendPlaceholder() {
    if (this.stopped) {
      return;
    }
    try {
      const resp = await this.sender.api.sendMessage({
        chat_id: this.sender.context.chat_id,
        text: this.text,
        link_preview_options: { is_disabled: true },
        ...this.message.message_thread_id ? { message_thread_id: this.message.message_thread_id } : {}
      });
      if (!resp.ok) {
        console.warn("[pending] 占位消息发送失败:", resp.status);
        return;
      }
      const json = await resp.json();
      this.messageId = json.ok ? json.result?.message_id ?? null : null;
      if (this.stopped) {
        await this.removePlaceholder();
      }
    } catch (e) {
      console.warn("[pending] 占位消息发送异常:", e.message);
    }
  }
  async removePlaceholder() {
    const id = this.messageId;
    this.messageId = null;
    if (id === null) {
      return;
    }
    if (!await deleteTransientMessage(this.sender.api, this.sender.context.chat_id, id) && this.context) {
      await saveBotReplyGroup(this.context, [id]);
    }
  }
  async stop() {
    this.stopped = true;
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.sending !== null) {
      await this.sending;
    }
    await this.removePlaceholder();
  }
}
const URL_RE = /https?:\/\/[^\s<>()]+/;
const ITEM_RE = /^\s*(?:[-*+]\s+)?(?:\[(\d+)\]|(\d+)[.、)])\s*(\S.*)$/;
const HEADING_KEYS = /^(?:参考来源|参考资料|参考链接|来源|引用|参考|references?|sources?|citations?)$/i;
const DIVIDER_RE$1 = /^\s*(?:[-*_]\s*){3,}$/;
function isHeadingLine(line) {
  let text = line.trim();
  text = text.replace(/^#{1,6}\s*/, "").trim();
  text = text.replace(/^(?:\*\*|__)/, "").replace(/(?:\*\*|__)$/, "").trim();
  text = text.replace(/[:：]\s*$/, "").trim();
  return HEADING_KEYS.test(text);
}
function parseTrailingRefs(lines) {
  let end = lines.length - 1;
  while (end >= 0 && lines[end].trim() === "") {
    end--;
  }
  const items = [];
  let i = end;
  while (i >= 0) {
    const match = lines[i].match(ITEM_RE);
    if (!match) {
      break;
    }
    const url = match[3].match(URL_RE)?.[0];
    if (!url) {
      break;
    }
    items.unshift({ index: match[1] ?? match[2], url });
    i--;
  }
  if (items.length === 0) {
    return null;
  }
  let start = i + 1;
  while (start - 1 >= 0) {
    const prev = lines[start - 1];
    if (prev.trim() === "" || isHeadingLine(prev) || DIVIDER_RE$1.test(prev)) {
      start--;
      continue;
    }
    break;
  }
  return { start, items };
}
function removeDuplicateBareUrls(line) {
  const linked =  new Set();
  for (const match of line.matchAll(/\]\((https?:\/\/[^\s)]+)\)/g)) {
    linked.add(match[1]);
  }
  if (linked.size === 0) {
    return line;
  }
  const held = [];
  let work = line.replace(/\]\((https?:\/\/[^\s)]+)\)/g, (whole) => {
    held.push(whole);
    return `${held.length - 1}`;
  });
  work = work.replace(/https?:\/\/[^\s<>()]+/g, (url) => {
    const tailMatch = url.match(/[，。、；：！？,.;:!?]+$/);
    const tail = tailMatch ? tailMatch[0] : "";
    const core = tail ? url.slice(0, -tail.length) : url;
    return linked.has(core) ? tail : url;
  });
  work = work.replace(/\uE000(\d+)\uE000/g, (_whole, index) => held[Number(index)]);
  return work.replace(/[ \t]{2,}/g, " ").replace(/[ \t]+([，。、；：！？,.;:!?])/g, "$1").replace(/[ \t]+$/, "");
}
function cleanupInlinedLine(line) {
  let work = line;
  work = work.replace(/\[(\d+)\]\((https?:\/\/[^\s)]+)\)/g, (whole, _num, url) => {
    const occurrences = (work.match(new RegExp(escapeRegExp(url), "g")) ?? []).length;
    return occurrences > 1 ? "" : whole;
  });
  const withoutLinks = work.replace(/\[\d+\]\([^)]+\)/g, "").trim();
  if (withoutLinks === "" && /\[\d+\]\(/.test(work)) {
    return null;
  }
  const stripped = withoutLinks.replace(/^(?:\*\*)?(?:参考来源|参考资料|参考链接|来源|引用|参考)(?:\*\*)?\s*[:：]\s*$/, "");
  if (stripped === "" && withoutLinks !== "") {
    return null;
  }
  work = work.replace(/^\s*(?:\*\*)?(?:参考来源|参考资料|参考链接|来源|引用|参考)(?:\*\*)?\s*[:：]\s*(?=\[)/, "");
  return work.replace(/[ \t]{2,}/g, " ").replace(/[ \t]+$/, "");
}
function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function linkifyMarkers(lines, refs) {
  let inCodeBlock = false;
  const out = [];
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      inCodeBlock = !inCodeBlock;
      out.push(line);
      continue;
    }
    if (inCodeBlock) {
      out.push(line);
      continue;
    }
    const linked = line.replace(/\[(\d+)\](?!\()/g, (whole, num) => {
      const url = refs.get(num);
      return url ? `[${num}](${url})` : whole;
    });
    const cleaned = cleanupInlinedLine(removeDuplicateBareUrls(linked));
    if (cleaned !== null) {
      out.push(cleaned);
    }
  }
  return out;
}
function inlineCitations(markdown) {
  if (!markdown.trim()) {
    return markdown;
  }
  const lines = markdown.split("\n");
  const parsed = parseTrailingRefs(lines);
  const refs =  new Map();
  if (parsed !== null) {
    for (const item of parsed.items) {
      if (!refs.has(item.index)) {
        refs.set(item.index, item.url);
      }
    }
  }
  const body = linkifyMarkers(parsed === null ? lines : lines.slice(0, parsed.start), refs);
  if (parsed !== null) {
    while (body.length > 0 && (body[body.length - 1].trim() === "" || DIVIDER_RE$1.test(body[body.length - 1]))) {
      body.pop();
    }
  }
  const compact = [];
  for (const line of body) {
    if (line.trim() === "" && compact.length > 0 && compact[compact.length - 1].trim() === "") {
      continue;
    }
    compact.push(line);
  }
  while (compact.length > 0 && compact[compact.length - 1].trim() === "") {
    compact.pop();
  }
  return compact.join("\n");
}
const CODE_MOVED_HINT = "（代码见下一条）";
const FENCE_RE$1 = /^ {0,3}(`+|~+)/;
function isFenceLine(line) {
  const match = line.match(FENCE_RE$1);
  if (!match || match[1].length < 3) {
    return null;
  }
  return { fence: match[1], info: line.slice(match[0].length) };
}
function splitFencedCodeBlocks(markdown) {
  const lines = markdown.split("\n");
  const proseLines = [];
  const codeBlocks = [];
  let i = 0;
  let inCode = false;
  let fence = "";
  let buffer = [];
  while (i < lines.length) {
    const line = lines[i];
    const fenceLine = isFenceLine(line);
    if (!inCode) {
      if (fenceLine) {
        inCode = true;
        fence = fenceLine.fence;
        buffer = [line];
        i++;
        continue;
      }
      proseLines.push(line);
      i++;
      continue;
    }
    buffer.push(line);
    if (fenceLine && fenceLine.fence[0] === fence[0] && fenceLine.fence.length >= fence.length && fenceLine.info.trim() === "") {
      codeBlocks.push(buffer.join("\n"));
      proseLines.push("", CODE_MOVED_HINT, "");
      buffer = [];
      inCode = false;
      fence = "";
    }
    i++;
  }
  if (inCode && buffer.length > 0) {
    codeBlocks.push(buffer.join("\n"));
    proseLines.push("", CODE_MOVED_HINT, "");
  }
  const prose = proseLines.join("\n").replace(/\n{3,}/g, "\n\n").trim();
  const code = codeBlocks.join("\n\n").trim();
  return { prose, code, hasCode: codeBlocks.length > 0 };
}
class MessageContext {
  chat_id;
  message_thread_id;
  message_id = null;
  reply_to_message_id = null;
  parse_mode = null;
  allow_sending_without_reply = null;
  disable_web_page_preview = null;
  constructor(chatID) {
    this.chat_id = chatID;
  }
  static fromMessage(message) {
    const ctx = new MessageContext(message.chat.id);
    ctx.disable_web_page_preview = true;
    ctx.message_thread_id = message.message_thread_id;
    if (message.chat.type === "group" || message.chat.type === "supergroup") {
      ctx.reply_to_message_id = message.message_id;
      ctx.allow_sending_without_reply = true;
    } else {
      ctx.reply_to_message_id = null;
    }
    return ctx;
  }
  static fromCallbackQuery(callbackQuery) {
    const chat = callbackQuery.message?.chat;
    if (!chat) {
      throw new Error("Chat not found");
    }
    const ctx = new MessageContext(chat.id);
    ctx.disable_web_page_preview = true;
    ctx.message_thread_id = callbackQuery.message && "message_thread_id" in callbackQuery.message ? callbackQuery.message.message_thread_id : void 0;
    if (chat.type === "group" || chat.type === "supergroup") {
      ctx.reply_to_message_id = callbackQuery.message.message_id;
      ctx.allow_sending_without_reply = true;
    } else {
      ctx.reply_to_message_id = null;
    }
    return ctx;
  }
}
const PAIRED_MARKERS = ["**", "__", "~~", "`"];
const FENCE_RE = /^\s*```/;
const DIVIDER_RE = /^\s*(?:[-*_]\s*){3,}$/;
const WORD_RE = /[\p{L}\p{So}]/u;
function restAfterMarker(rest) {
  if (rest === "") {
    return "";
  }
  return /^[ \t]/.test(rest) ? rest.trim() : null;
}
function parseHeadingLine(line) {
  const match = /^(#{1,6})(.*)$/.exec(line);
  if (!match) {
    return null;
  }
  const content = restAfterMarker(match[2]);
  return content === null ? null : { prefix: `${match[1]} `, content };
}
function parseOrderedLine(line) {
  const match = /^([ \t]*)(\d+[.、)])(.*)$/.exec(line);
  if (!match) {
    return null;
  }
  const content = restAfterMarker(match[3]);
  return content === null ? null : { prefix: `${match[1]}${match[2]} `, content };
}
function parseUnorderedLine(line) {
  const match = /^([ \t]*)([-*+])(.*)$/.exec(line);
  if (!match) {
    return null;
  }
  const content = restAfterMarker(match[3]);
  return content === null ? null : { prefix: `${match[1]}${match[2]} `, content };
}
function parseQuoteLine(line) {
  const match = /^([ \t]*>)(.*)$/.exec(line);
  if (!match) {
    return null;
  }
  const content = restAfterMarker(match[2]);
  return content === null ? null : { prefix: `${match[1]} `, content };
}
function parseBlockLine(line) {
  return parseHeadingLine(line) ?? parseOrderedLine(line) ?? parseUnorderedLine(line) ?? parseQuoteLine(line);
}
function isFence(line) {
  return FENCE_RE.test(line);
}
function isTableSeparator$1(line) {
  if (!line.includes("|")) {
    return false;
  }
  const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
  return cells.every((cell) => /^:?-{2,}:?$/.test(cell.trim()));
}
function isBlockStarter(line) {
  return isFence(line) || parseBlockLine(line) !== null || DIVIDER_RE.test(line) || isTableSeparator$1(line) || line.trim().startsWith("|");
}
function stripInlineMarkers(text) {
  return text.replace(/\*\*/g, "").replace(/__/g, "").replace(/~~/g, "").replace(/`/g, "").trim();
}
function hasWordContent(text) {
  const withoutMarker = stripInlineMarkers(text).replace(/^\s*(?:\d+[.、)]|[-*+])\s*/, "");
  return WORD_RE.test(withoutMarker);
}
function splitBlocks(lines) {
  const blocks = [];
  let current = [];
  let inFence = false;
  const flush = () => {
    if (current.length > 0) {
      blocks.push(current);
      current = [];
    }
  };
  lines.forEach((line, index) => {
    if (isFence(line)) {
      inFence = !inFence;
      flush();
      return;
    }
    if (inFence) {
      return;
    }
    if (line.trim() === "") {
      flush();
      return;
    }
    current.push(index);
  });
  flush();
  return blocks;
}
function balanceMarkers(text, markers = PAIRED_MARKERS) {
  const lines = text.split("\n");
  const outLines = [];
  const stack = [];
  lines.forEach((line, lineIndex) => {
    let out = "";
    let i = 0;
    const appendCloser = (entry) => {
      if (entry.line === lineIndex) {
        out += entry.marker;
      } else {
        outLines[entry.line] += entry.marker;
      }
    };
    while (i < line.length) {
      const inCode = stack.length > 0 && stack[stack.length - 1].marker === "`";
      const marker = markers.find((m) => (inCode ? m === "`" : true) && line.startsWith(m, i));
      if (!marker) {
        out += line[i];
        i++;
        continue;
      }
      const depth = stack.map((entry) => entry.marker).lastIndexOf(marker);
      if (depth >= 0) {
        while (stack.length - 1 > depth) {
          appendCloser(stack.pop());
        }
        stack.pop();
        out += marker;
      } else if (stack.length === 0 && line.slice(i + marker.length).trim() === "") {
        i += marker.length;
        continue;
      } else {
        stack.push({ marker, line: lineIndex });
        out += marker;
      }
      i += marker.length;
    }
    outLines.push(out);
  });
  while (stack.length > 0) {
    const open = stack.pop();
    outLines[open.line] += open.marker;
  }
  const result = outLines.join("\n");
  return { text: result, changed: result !== text };
}
const LINK_TAIL_RE = /\[[^\]\n]*\]$/;
const LINK_HEAD_RE = /^\(https?:\/\/[^\s)]+\)/;
function joinSplitLinks(lines) {
  const out = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isFence(line)) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }
    let merged = line.trimEnd();
    while (i + 1 < lines.length) {
      const next = lines[i + 1].trim();
      if (!LINK_TAIL_RE.test(merged) || !LINK_HEAD_RE.test(next)) {
        break;
      }
      merged += next;
      i++;
    }
    out.push(merged);
  }
  return out;
}
function closeFences(lines) {
  const count = lines.filter(isFence).length;
  return count % 2 === 0 ? lines : [...lines, "```"];
}
function mergeEmptyBlocks(lines) {
  const out = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isFence(line)) {
      inFence = !inFence;
      out.push(line);
      continue;
    }
    if (inFence) {
      out.push(line);
      continue;
    }
    if (DIVIDER_RE.test(line)) {
      out.push(line);
      continue;
    }
    const parsed = parseBlockLine(line);
    if (!parsed || hasWordContent(parsed.content)) {
      out.push(line);
      continue;
    }
    const next = lines[i + 1];
    const canMerge = next !== void 0 && next.trim() !== "" && !isBlockStarter(next);
    if (canMerge) {
      const merged = stripInlineMarkers(next);
      if (merged) {
        const keep = parsed.content.trim();
        out.push(`${parsed.prefix}${keep ? `${keep} ` : ""}${merged}`);
        i++;
        continue;
      }
    }
  }
  return out;
}
function repairStructure(markdown) {
  const lines = mergeEmptyBlocks(closeFences(joinSplitLinks(markdown.split("\n"))));
  const repaired = [...lines];
  for (const block of splitBlocks(lines)) {
    const text = block.map((index) => repaired[index]).join("\n");
    const balanced = balanceMarkers(text);
    if (balanced.changed) {
      balanced.text.split("\n").forEach((line, offset) => {
        repaired[block[offset]] = line;
      });
    }
  }
  return repaired.join("\n");
}
const HTML_TAG_RE = /<[^>]*>/g;
const ENTITY_MAP = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
function decodeEntities(text) {
  return text.replace(/&(?:amp|lt|gt|quot|#39);/g, (entity) => ENTITY_MAP[entity] ?? entity);
}
function visibleOf(source) {
  return decodeEntities(source).replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/\[([^\]]+)\]\([^)]*\)/g, (_match, text) => {
    const trimmed = text.trim();
    return /^\d+$/.test(trimmed) ? `[${trimmed}]` : text;
  }).replace(/^\s*#{1,6}\s*/, "").replace(/^\s*>\s?/, "").replace(/^\s*(?:\d+[.、)]|[-*+])\s+/, "").replace(/\*\*|__|~~|`/g, "").replace(/[*_]/g, "").replace(/\s+/g, "");
}
function checkFidelity(source, html) {
  const rendered = decodeEntities(html.replace(HTML_TAG_RE, "")).replace(/[*_•\s]/g, "");
  const lines = source.split("\n");
  const missing = [];
  let missingChars = 0;
  let totalChars = 0;
  let inFence = false;
  let inTable = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (isFence(line)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) {
      continue;
    }
    if (isTableSeparator$1(lines[i + 1] ?? "")) {
      inTable = true;
      continue;
    }
    if (inTable) {
      if (line.trim() === "") {
        inTable = false;
      }
      continue;
    }
    if (DIVIDER_RE.test(line)) {
      continue;
    }
    const visible = visibleOf(line);
    if (visible.length < 2) {
      continue;
    }
    totalChars += visible.length;
    if (!rendered.includes(visible)) {
      missingChars += visible.length;
      missing.push(line.trim().slice(0, 60));
    }
  }
  return { ok: missing.length === 0, missing: missing.slice(0, 3), missingChars, totalChars };
}
const FIDELITY_LOSS_THRESHOLD = 0.1;
function needsPlainTextFallback(result) {
  if (result.ok || result.totalChars === 0) {
    return false;
  }
  return result.missingChars / result.totalChars > FIDELITY_LOSS_THRESHOLD;
}
function escapeHtml$1(text) {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function escapeHtmlForCode(text) {
  return escapeHtml$1(text);
}
function renderInline(text) {
  let result = text;
  const codeSegments = [];
  result = result.replace(/`([^`\n]+)`/g, (_match, code) => {
    const placeholder = `\0CODE${codeSegments.length}\0`;
    codeSegments.push(`<code>${code}</code>`);
    return placeholder;
  });
  result = result.replace(
    /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g,
    (_match, linkText, url) => {
      const trimmed = linkText.trim();
      const text2 = /^\d+$/.test(trimmed) ? `[${trimmed}]` : linkText;
      return `<a href="${url.replace(/"/g, "&quot;")}">${text2}</a>`;
    }
  );
  result = result.replace(/\*\*\*([^*\n]+)\*\*\*/g, "<b><i>$1</i></b>");
  result = result.replace(
    /\*\*(?!\s)((?:[^*]|\*(?!\*))+?)(?<!\s)\*\*/g,
    (_match, content) => `<b>${content}</b>`
  );
  result = result.replace(
    /(^|[^A-Za-z0-9_])__([^_\n]+?)__(?![A-Za-z0-9_])/g,
    (_match, prefix, content) => `${prefix}<b>${content}</b>`
  );
  result = result.replace(/~~([^~\n]+)~~/g, "<s>$1</s>");
  result = result.replace(
    /(^|[^*\w])\*(?!\s)([^*\n]+?)(?<!\s)\*(?!\*)/g,
    (_match, prefix, content) => `${prefix}<i>${content}</i>`
  );
  result = result.replace(
    /(^|[^A-Za-z0-9_])_(?!\s)([^_\n]+?)(?<!\s)_(?![A-Za-z0-9_])/g,
    (_match, prefix, content) => `${prefix}<i>${content}</i>`
  );
  result = result.replace(/\x00CODE(\d+)\x00/g, (_match, idx) => {
    return codeSegments[Number.parseInt(idx, 10)] || "";
  });
  return result;
}
function processInlineLine(text) {
  return renderInline(escapeHtml$1(text));
}
function isHeading(line) {
  const match = line.match(/^(#{1,6})\s+(.+)$/);
  if (match) {
    return { level: match[1].length, text: match[2].trim() };
  }
  return null;
}
function isUnorderedList(line) {
  const match = line.match(/^(\s*)([-*+])\s+(.+)$/);
  if (match) {
    return { text: match[3], indent: match[1].length };
  }
  return null;
}
function isOrderedList(line) {
  const match = line.match(/^(\s*)(\d+)\.\s+(.+)$/);
  if (match) {
    return { num: match[2], text: match[3], indent: match[1].length };
  }
  return null;
}
function isBlockquote(line) {
  const match = line.match(/^>\s?(.*)$/);
  if (match) {
    return { text: match[1] };
  }
  return null;
}
function isDivider(line) {
  return /^([-*_])\1{2,}\s*$/.test(line);
}
function isTableSeparator(line) {
  const cells = line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|");
  return cells.length > 0 && cells.every((cell) => /^\s*:?-{2,}:?\s*$/.test(cell));
}
function splitTableRow(line) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
}
function tableToList(rows, format = (text) => text) {
  const header = rows.length > 0 ? splitTableRow(rows[0]) : [];
  const body = rows.slice(2).filter((row) => row.trim() !== "");
  const items = body.map((row) => {
    const cells = splitTableRow(row);
    const key = format(cells[0] || "");
    const rest = cells.slice(1);
    const detail = rest.map((cell, index) => {
      const label = header[index + 1];
      return label && rest.length > 1 ? `${label}：${cell}` : cell;
    }).filter((cell) => cell !== "").map((cell) => format(cell)).join("；");
    if (!key) {
      return `- ${detail}`;
    }
    const boldKey = `<b>${key}</b>`;
    return detail ? `- ${boldKey}：${detail}` : `- ${boldKey}`;
  });
  return items.join("\n");
}
function markdownToHtml(markdown, options = {}) {
  const lines = markdown.split("\n");
  const output = [];
  let i = 0;
  let inCodeBlock = false;
  let codeBlockLang = "";
  let codeBlockLines = [];
  let inBlockquote = false;
  let blockquoteLines = [];
  let paragraphLines = [];
  const flushBlockquote = () => {
    if (inBlockquote) {
      output.push(`<blockquote expandable>${processInlineLine(blockquoteLines.join("\n"))}</blockquote>`);
      inBlockquote = false;
      blockquoteLines = [];
    }
  };
  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      output.push(processInlineLine(paragraphLines.join("\n")));
      paragraphLines = [];
    }
  };
  while (i < lines.length) {
    const line = lines[i];
    const codeBlockStart = line.match(/^```(\w*)\s*$/);
    if (codeBlockStart) {
      flushBlockquote();
      flushParagraph();
      if (inCodeBlock) {
        const code = codeBlockLines.join("\n");
        if (codeBlockLang) {
          output.push(`<pre><code class="language-${codeBlockLang}">${escapeHtmlForCode(code)}</code></pre>`);
        } else {
          output.push(`<pre><code>${escapeHtmlForCode(code)}</code></pre>`);
        }
        inCodeBlock = false;
        codeBlockLang = "";
        codeBlockLines = [];
        i++;
        continue;
      } else {
        inCodeBlock = true;
        codeBlockLang = codeBlockStart[1] || "";
        codeBlockLines = [];
        i++;
        continue;
      }
    }
    if (inCodeBlock) {
      codeBlockLines.push(line);
      i++;
      continue;
    }
    if (line.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      flushBlockquote();
      flushParagraph();
      const tableLines = [line, lines[i + 1]];
      i += 2;
      while (i < lines.length && lines[i].trim() !== "" && lines[i].includes("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      if (options.tableAsList) {
        const list = tableToList(tableLines, processInlineLine);
        if (list) {
          output.push(list);
        }
      } else {
        output.push(`<pre>${escapeHtmlForCode(tableLines.join("\n"))}</pre>`);
      }
      continue;
    }
    if (isDivider(line)) {
      flushBlockquote();
      flushParagraph();
      output.push("");
      i++;
      continue;
    }
    const heading = isHeading(line);
    if (heading) {
      flushBlockquote();
      flushParagraph();
      output.push(`<b>${processInlineLine(heading.text)}</b>`);
      i++;
      continue;
    }
    const blockquote = isBlockquote(line);
    if (blockquote) {
      flushParagraph();
      inBlockquote = true;
      blockquoteLines.push(blockquote.text);
      i++;
      continue;
    } else if (inBlockquote) {
      flushBlockquote();
    }
    const ulItem = isUnorderedList(line);
    if (ulItem) {
      flushParagraph();
      const indent = "  ".repeat(Math.floor(ulItem.indent / 2));
      output.push(`${indent}• ${processInlineLine(ulItem.text)}`);
      i++;
      continue;
    }
    const olItem = isOrderedList(line);
    if (olItem) {
      flushParagraph();
      const indent = "  ".repeat(Math.floor(olItem.indent / 2));
      output.push(`${indent}${olItem.num}. ${processInlineLine(olItem.text)}`);
      i++;
      continue;
    }
    flushBlockquote();
    paragraphLines.push(line);
    i++;
  }
  if (inCodeBlock && codeBlockLines.length > 0) {
    const code = codeBlockLines.join("\n");
    if (codeBlockLang) {
      output.push(`<pre><code class="language-${codeBlockLang}">${escapeHtmlForCode(code)}</code></pre>`);
    } else {
      output.push(`<pre><code>${escapeHtmlForCode(code)}</code></pre>`);
    }
  }
  if (inBlockquote) {
    flushBlockquote();
  }
  flushParagraph();
  return output.join("\n");
}
const EXPANDABLE_REPLY_MIN_LENGTH = 100;
function wrapInExpandableBlockquote(html, minLength = EXPANDABLE_REPLY_MIN_LENGTH) {
  const trimmed = html.trim();
  if (!trimmed || trimmed.length < minLength) {
    return html;
  }
  if (/^<blockquote expandable>[\s\S]*<\/blockquote>$/.test(trimmed)) {
    return html;
  }
  if (/<pre[\s>]/i.test(trimmed)) {
    return html;
  }
  const inner = trimmed.replace(/<blockquote expandable>/g, "").replace(/<\/?blockquote>/g, "");
  return `<blockquote expandable>${inner}</blockquote>`;
}
function escapeTextAsHtml(text) {
  return escapeHtml$1(text);
}
function renderMessage(parse_mode, message) {
  if (parse_mode === "HTML") {
    const repaired = repairStructure(message);
    const html = markdownToHtml(repaired, { tableAsList: FEATURES.tableAsList });
    const fidelity = checkFidelity(repaired, html);
    if (needsPlainTextFallback(fidelity)) {
      console.warn("[render] 保真校验失败, 退回纯文本:", fidelity.missing.join(" | "));
    }
    const body = needsPlainTextFallback(fidelity) ? escapeTextAsHtml(repaired) : html;
    return wrapInExpandableBlockquote(body) ;
  }
  return message;
}
function splitMarkdownByParagraphs(message, maxChars) {
  const paragraphs = message.split(/\n\n+/);
  const chunks = [];
  let current = "";
  for (const para of paragraphs) {
    if (para.length > maxChars) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      const lines = para.split("\n");
      let sub = "";
      for (const line of lines) {
        if ((sub + "\n" + line).length > maxChars) {
          if (sub) chunks.push(sub);
          if (line.length > maxChars) {
            chunks.push(line);
            sub = "";
          } else {
            sub = line;
          }
        } else {
          sub = sub ? sub + "\n" + line : line;
        }
      }
      if (sub) chunks.push(sub);
      continue;
    }
    if ((current + "\n\n" + para).length > maxChars) {
      if (current) chunks.push(current);
      current = para;
    } else {
      current = current ? current + "\n\n" + para : para;
    }
  }
  if (current) chunks.push(current);
  return chunks.length > 0 ? chunks : [message];
}
function splitMarkdownForHtml(message, maxLen) {
  const fits = (md) => renderMessage("HTML", md).length <= maxLen;
  const paragraphs = message.split(/\n{2,}/);
  const chunks = [];
  let current = "";
  for (const para of paragraphs) {
    const candidate = current ? `${current}

${para}` : para;
    if (fits(candidate)) {
      current = candidate;
      continue;
    }
    if (current) {
      chunks.push(current);
      current = "";
    }
    if (fits(para)) {
      current = para;
      continue;
    }
    let sub = "";
    for (const line of para.split("\n")) {
      const lineCandidate = sub ? `${sub}
${line}` : line;
      if (fits(lineCandidate)) {
        sub = lineCandidate;
        continue;
      }
      if (sub) {
        chunks.push(sub);
        sub = "";
      }
      if (fits(line)) {
        sub = line;
      } else {
        for (let i = 0; i < line.length; i += Math.floor(maxLen / 2)) {
          chunks.push(line.slice(i, i + Math.floor(maxLen / 2)));
        }
      }
    }
    if (sub) {
      current = sub;
    }
  }
  if (current) {
    chunks.push(current);
  }
  return chunks.length > 0 ? chunks : [message];
}
class MessageSender {
  api;
  context;
  sentMessageIds = [];
  deliveryFailed = false;
  replyIdSink;
  wasDelivered() {
    return !this.deliveryFailed;
  }
  resetDelivery() {
    this.deliveryFailed = false;
  }
  async trackDelivery(response) {
    let ok = false;
    try {
      ok = response.ok && (await response.clone().json()).ok === true;
    } catch {
    }
    if (!ok)
      this.deliveryFailed = true;
    return response;
  }
  constructor(token, context) {
    this.api = createTelegramBotAPI(token);
    this.context = context;
    this.sendRichText = this.sendRichText.bind(this);
    this.sendPlainText = this.sendPlainText.bind(this);
    this.sendPhoto = this.sendPhoto.bind(this);
  }
  getSentMessageIds() {
    const ids = this.sentMessageIds;
    this.sentMessageIds = [];
    return ids;
  }
  async recordSentMessageId(resp) {
    try {
      const json = await resp.clone().json();
      if (json.ok && json.result?.message_id) {
        const id = json.result.message_id;
        this.replyIdSink?.add(id);
        if (!this.sentMessageIds.includes(id)) {
          this.sentMessageIds.push(id);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }
  static fromMessage(token, message) {
    return new MessageSender(token, MessageContext.fromMessage(message));
  }
  static forCommand(context, message) {
    const sender = MessageSender.fromMessage(context.SHARE_CONTEXT.botToken, message);
    sender.replyIdSink = context.commandReplyIds;
    return sender;
  }
  static fromCallbackQuery(token, callbackQuery) {
    return new MessageSender(token, MessageContext.fromCallbackQuery(callbackQuery));
  }
  static fromUpdate(token, update) {
    if (update.callback_query) {
      return MessageSender.fromCallbackQuery(token, update.callback_query);
    }
    if (update.message) {
      return MessageSender.fromMessage(token, update.message);
    }
    throw new Error("Invalid update");
  }
  update(context) {
    if (!this.context) {
      this.context = context;
      return this;
    }
    for (const key in context) {
      this.context[key] = context[key];
    }
    return this;
  }
  async sendMessage(message, context, fallbackText) {
    const doSend = async (text, parseMode2) => {
      if (context?.message_id) {
        const params = {
          chat_id: context.chat_id,
          message_id: context.message_id,
          parse_mode: parseMode2 || void 0,
          text
        };
        if (context.disable_web_page_preview) {
          params.link_preview_options = {
            is_disabled: true
          };
        }
        return this.api.editMessageText(params);
      } else {
        const params = {
          chat_id: context.chat_id,
          ...context.message_thread_id ? { message_thread_id: context.message_thread_id } : {},
          parse_mode: parseMode2 || void 0,
          text
        };
        if (context.reply_to_message_id) {
          params.reply_parameters = {
            message_id: context.reply_to_message_id,
            chat_id: context.chat_id,
            allow_sending_without_reply: context.allow_sending_without_reply || void 0
          };
        }
        if (context.disable_web_page_preview) {
          params.link_preview_options = {
            is_disabled: true
          };
        }
        return this.api.sendMessage(params);
      }
    };
    const parseMode = context.parse_mode;
    let resp = await doSend(message, parseMode);
    if (resp.status === 429) {
      const body = await resp.clone().json().catch(() => ({}));
      const retryAfter = Number(resp.headers.get("Retry-After") || body.parameters?.retry_after);
      if (retryAfter > 0 && retryAfter <= 10) {
        await new Promise((resolve) => setTimeout(resolve, retryAfter * 1e3));
        resp = await doSend(message, parseMode);
      }
    }
    if (resp.status === 400 && context.message_id) {
      const body = await resp.clone().json().catch(() => ({}));
      if (String(body.description).toLowerCase().includes("message is not modified")) {
        return new Response(JSON.stringify({ ok: true, result: { message_id: context.message_id } }), { headers: { "content-type": "application/json" } });
      }
    }
    if (resp.status === 400 && parseMode) {
      const unwrapped = message.replace(/^<blockquote expandable>([\s\S]*)<\/blockquote>$/, "$1");
      if (unwrapped !== message) {
        console.error("[sendMessage] HTML parse failed with expandable blockquote, retry without wrap");
        resp = await doSend(unwrapped, parseMode);
      }
    }
    if (resp.status === 400 && parseMode) {
      console.error("[sendMessage] HTML parse failed, retrying as plain text");
      resp = await doSend(fallbackText || message, null);
    }
    return resp;
  }
  async trySendRichMessage(message, context) {
    try {
      const richMessage = { markdown: message };
      if (context.message_id) {
        const editParams = {
          chat_id: context.chat_id,
          message_id: context.message_id,
          rich_message: richMessage
        };
        return await this.api.editMessageText(editParams);
      }
      const params = {
        chat_id: context.chat_id,
        ...context.message_thread_id ? { message_thread_id: context.message_thread_id } : {},
        rich_message: richMessage
      };
      if (context.reply_to_message_id) {
        params.reply_parameters = {
          message_id: context.reply_to_message_id,
          chat_id: context.chat_id,
          allow_sending_without_reply: context.allow_sending_without_reply || void 0
        };
      }
      return await this.api.sendRichMessage(params);
    } catch (e) {
      console.error("[sendRichMessage] request error:", e);
      return null;
    }
  }
  isRichMessageSizeError(resp) {
    if (!resp) {
      return false;
    }
    return resp.status === 400;
  }
  async trySendRichMessageChunked(message, context) {
    const chunks = splitMarkdownByParagraphs(message, 28e3);
    if (chunks.length <= 1) {
      return null;
    }
    let lastResp = null;
    let successCount = 0;
    for (let i = 0; i < chunks.length; i++) {
      try {
        const params = {
          chat_id: context.chat_id,
          ...context.message_thread_id ? { message_thread_id: context.message_thread_id } : {},
          rich_message: { markdown: chunks[i] }
        };
        if (i === 0 && context.reply_to_message_id) {
          params.reply_parameters = {
            message_id: context.reply_to_message_id,
            chat_id: context.chat_id,
            allow_sending_without_reply: context.allow_sending_without_reply || void 0
          };
        }
        const resp = await this.api.sendRichMessage(params);
        if (resp.status === 200) {
          await this.trackDelivery(resp);
          await this.recordSentMessageId(resp);
          lastResp = resp;
          successCount++;
        } else {
          const errBody = await resp.clone().text().catch(() => "");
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
  async sendSplitHtmlMessage(message, context) {
    const chatContext = { ...context };
    chatContext.parse_mode = "HTML";
    const limit = 4096;
    const chunks = splitMarkdownForHtml(message, limit);
    let lastResp = null;
    for (let i = 0; i < chunks.length; i++) {
      if (i > 0) {
        chatContext.message_id = null;
      }
      const resp = await this.trackDelivery(await this.sendMessage(renderMessage(chatContext.parse_mode, chunks[i]), chatContext, chunks[i]));
      if (resp.status === 200) {
        await this.recordSentMessageId(resp);
        lastResp = resp;
      } else {
        console.error(`[sendSplitHtml] chunk ${i + 1}/${chunks.length} failed (${resp.status}), stop`);
        lastResp = resp;
        break;
      }
    }
    if (lastResp === null) {
      throw new Error("Send message failed");
    }
    return lastResp;
  }
  async sendSplitPlainTextMessage(message, context) {
    const chatContext = { ...context };
    chatContext.parse_mode = null;
    const limit = 4096;
    let lastResp = null;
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
      throw new Error("Send message failed");
    }
    return lastResp;
  }
  async sendLongMessage(message, context) {
    message = inlineCitations(message);
    if (context.parse_mode) {
      const { prose, code, hasCode } = splitFencedCodeBlocks(message);
      if (hasCode && prose) {
        const resp = await this.sendLongMessageCore(prose, context);
        if (resp.ok && !this.deliveryFailed)
          await this.sendFollowUpMessage(code, resp, context);
        return resp;
      }
      if (hasCode) {
        message = code;
      }
    }
    return this.sendLongMessageCore(message, context);
  }
  async sendFollowUpMessage(code, firstResp, context) {
    try {
      const json = await firstResp.clone().json();
      const replyTo = json?.result?.message_id;
      if (!replyTo) {
        this.deliveryFailed = true;
        console.error("[sendFollowUpMessage] no message_id from previous response, skip code message");
        return;
      }
      const codeContext = {
        ...context,
        message_id: null,
        reply_to_message_id: replyTo,
        allow_sending_without_reply: true
      };
      await this.sendLongMessageCore(code, codeContext);
    } catch (e) {
      this.deliveryFailed = true;
      console.error("[sendFollowUpMessage] failed to send code message:", e);
    }
  }
  async sendLongMessageCore(message, context) {
    const chatContext = { ...context };
    const limit = 4096;
    if (message.length <= limit) {
      const resp = await this.trackDelivery(await this.sendMessage(renderMessage(context.parse_mode, message), chatContext, message));
      if (resp.status === 200)
        await this.recordSentMessageId(resp);
      return resp;
    }
    if (chatContext.parse_mode) {
      try {
        const htmlResp = await this.sendSplitHtmlMessage(message, chatContext);
        return htmlResp;
      } catch (e) {
        this.deliveryFailed = true;
        throw e;
      }
    }
    return await this.sendSplitPlainTextMessage(message, chatContext);
  }
  async deletePlaceholderIfExists(chatContext) {
    if (chatContext.message_id) {
      await deleteTransientMessage(this.api, chatContext.chat_id, chatContext.message_id);
    }
  }
  async sendStreamPreview(message) {
    const text = message.length > 4096 ? `${message.slice(0, 4080)}
…（生成中）` : message;
    const response = await this.sendMessage(text, { ...this.context, parse_mode: null });
    if (response.ok)
      await this.recordSentMessageId(response);
    return response;
  }
  async sendRawMessage(message) {
    const response = await this.api.sendMessage(this.applyLinkPreview({
      ...message,
      message_thread_id: message.message_thread_id ?? this.context.message_thread_id
    }));
    await this.recordSentMessageId(response);
    return response;
  }
  async editRawMessage(message) {
    const response = await this.api.editMessageText(this.applyLinkPreview(message));
    await this.recordSentMessageId(response);
    return response;
  }
  applyLinkPreview(params) {
    if (params.link_preview_options) {
      return params;
    }
    return { ...params, link_preview_options: { is_disabled: true } };
  }
  sendRichText(message, parseMode = ENV.DEFAULT_PARSE_MODE) {
    if (!this.context) {
      throw new Error("Message context not set");
    }
    return this.sendLongMessage(message, {
      ...this.context,
      parse_mode: parseMode
    });
  }
  sendPlainText(message) {
    if (!this.context) {
      throw new Error("Message context not set");
    }
    return this.sendLongMessage(message, {
      ...this.context,
      parse_mode: null
    });
  }
  async sendPhoto(photo, options = {}) {
    if (!this.context) {
      throw new Error("Message context not set");
    }
    const params = {
      chat_id: this.context.chat_id,
      ...this.context.message_thread_id ? { message_thread_id: this.context.message_thread_id } : {},
      photo
    };
    if (options.caption) {
      params.caption = options.caption;
      params.parse_mode = options.parseMode ?? void 0;
    }
    if (options.hasSpoiler) {
      params.has_spoiler = true;
    }
    if (this.context.reply_to_message_id) {
      params.reply_parameters = {
        message_id: this.context.reply_to_message_id,
        chat_id: this.context.chat_id,
        allow_sending_without_reply: this.context.allow_sending_without_reply || void 0
      };
    }
    const response = await this.api.sendPhoto(params);
    await this.recordSentMessageId(response);
    return response;
  }
}
const MEDIA_GROUP_IMAGE_CACHE_TTL_MS = 24 * 60 * 60 * 1e3;
const MEDIA_GROUP_IMAGE_CACHE_MAX = 200;
const pendingMediaGroups =  new Map();
const completedMediaGroups =  new Map();
function scopedGroup(groupId, chatId, botId) {
  return chatId === void 0 ? groupId : `${botId ?? ""}:${chatId}:${groupId}`;
}
function collectMediaGroup(message, quietMs = 1500, scope = "") {
  const groupId = `${scope}:${scopedGroup(message.media_group_id, message.chat.id)}`;
  const completed = completedMediaGroups.get(groupId);
  if (completed && completed.expires > Date.now()) {
    if (!completed.messages.some((item) => item.message_id === message.message_id)) {
      completed.messages = [...completed.messages, message].sort((a, b) => a.message_id - b.message_id);
    }
    return Promise.resolve(completed.messages);
  }
  if (completed) {
    completedMediaGroups.delete(groupId);
  }
  let entry = pendingMediaGroups.get(groupId);
  if (!entry) {
    let resolveRef;
    const deferred = new Promise((resolve) => {
      resolveRef = resolve;
    });
    entry = { messages: [], timer: null, deferred, resolve: resolveRef };
    pendingMediaGroups.set(groupId, entry);
  }
  if (!entry.messages.some((item) => item.message_id === message.message_id)) {
    entry.messages.push(message);
  }
  entry.messages.sort((a, b) => a.message_id - b.message_id);
  if (entry.timer) {
    clearTimeout(entry.timer);
  }
  entry.timer = setTimeout(() => {
    pendingMediaGroups.delete(groupId);
    completedMediaGroups.set(groupId, { messages: entry.messages, expires: Date.now() + MEDIA_GROUP_IMAGE_CACHE_TTL_MS });
    while (completedMediaGroups.size > MEDIA_GROUP_IMAGE_CACHE_MAX) completedMediaGroups.delete(completedMediaGroups.keys().next().value);
    entry.resolve(entry.messages);
  }, quietMs);
  return entry.deferred;
}
const mediaGroupImageCache =  new Map();
function recordMediaGroupImages(groupId, fileIds, chatId, botId) {
  groupId = scopedGroup(groupId, chatId, botId);
  const expires = Date.now() + MEDIA_GROUP_IMAGE_CACHE_TTL_MS;
  const entry = mediaGroupImageCache.get(groupId);
  if (entry) {
    for (const id of fileIds) {
      if (!entry.fileIds.includes(id)) {
        entry.fileIds.push(id);
      }
    }
    entry.expires = expires;
    return;
  }
  while (mediaGroupImageCache.size >= MEDIA_GROUP_IMAGE_CACHE_MAX) {
    const oldest = mediaGroupImageCache.keys().next();
    if (oldest.done) {
      break;
    }
    mediaGroupImageCache.delete(oldest.value);
  }
  mediaGroupImageCache.set(groupId, { fileIds: [...fileIds], expires });
}
function getMediaGroupImageFileIds(groupId, chatId, botId) {
  const key = scopedGroup(groupId, chatId, botId);
  const entry = mediaGroupImageCache.get(key);
  if (!entry) {
    return null;
  }
  if (entry.expires < Date.now()) {
    mediaGroupImageCache.delete(key);
    return null;
  }
  return entry.fileIds;
}
const CHAT_CAPACITY = 300;
const CHAT_COUNT_MAX = 50;
const THREAD_MAX_DEPTH = 30;
const chatCaches =  new Map();
function chatKeyOf(message) {
  return `${message.chat.id}`;
}
function recordChatMessage(message) {
  const chatKey = chatKeyOf(message);
  let msgMap = chatCaches.get(chatKey);
  if (!msgMap) {
    msgMap =  new Map();
    chatCaches.set(chatKey, msgMap);
    if (chatCaches.size > CHAT_COUNT_MAX) {
      const oldest = chatCaches.keys().next().value;
      if (oldest !== void 0 && oldest !== chatKey) {
        chatCaches.delete(oldest);
      }
    }
  }
  msgMap.set(message.message_id, {
    message,
    replyToId: message.reply_to_message?.message_id
  });
  if (msgMap.size > CHAT_CAPACITY) {
    const oldest = msgMap.keys().next().value;
    if (oldest !== void 0) {
      msgMap.delete(oldest);
    }
  }
}
function sameChat(a, b) {
  return `${a.chat.id}` === `${b.chat.id}`;
}
function collectReplyThread(referenced) {
  const collected =  new Map();
  let cursor = referenced;
  for (let depth = 0; cursor && depth < THREAD_MAX_DEPTH; depth++) {
    if (collected.has(cursor.message_id)) {
      break;
    }
    if (!sameChat(cursor, referenced)) {
      break;
    }
    collected.set(cursor.message_id, cursor);
    if (cursor.reply_to_message && sameChat(cursor.reply_to_message, referenced)) {
      cursor = cursor.reply_to_message;
      continue;
    }
    const msgMap = chatCaches.get(chatKeyOf(referenced));
    const cached = msgMap?.get(cursor.message_id);
    const replyToId = cached?.replyToId;
    if (replyToId === void 0) {
      break;
    }
    const upstream = msgMap?.get(replyToId);
    cursor = upstream?.message;
  }
  return [...collected.values()].sort((a, b) => a.message_id - b.message_id);
}
function threadDisplayName(message) {
  const from = message.from;
  if (from) {
    return from.first_name || from.last_name || from.username || `用户${from.id}`;
  }
  return message.sender_chat?.title || "匿名";
}
function isReplyToThisBot(message, context) {
  const author = message.reply_to_message?.from;
  return !!author && `${author.id}` === `${context.SHARE_CONTEXT.botId}`;
}
async function chatWithMessage(message, params, context, modifier, imageMode = "none", imageExtractFailed = 0) {
  const sender = MessageSender.fromMessage(context.SHARE_CONTEXT.botToken, message);
  let pendingIds = [];
  let replyIds = [];
  try {
    try {
      const msg = await sender.sendPlainText(PENDING_TEXT).then((r) => r.json());
      if (msg.ok && msg.result?.message_id)
        sender.update({ message_id: msg.result.message_id });
    } catch (e) {
      console.error(e);
    }
    pendingIds = sender.getSentMessageIds();
    const api = createTelegramBotAPI(context.SHARE_CONTEXT.botToken);
    setTimeout(() => api.sendChatAction({
      chat_id: message.chat.id,
      action: "typing",
      ...message.message_thread_id ? { message_thread_id: message.message_thread_id } : {}
    }).catch(console.error), 0);
    let onStream = null;
    let nextEnableTime = null;
    if (ENV.STREAM_MODE) {
      onStream = async (text) => {
        try {
          if (nextEnableTime && nextEnableTime > Date.now()) {
            return;
          }
          const resp = await sender.sendStreamPreview(text);
          if (resp.status === 429) {
            const retryAfter = Number.parseInt(resp.headers.get("Retry-After") || "");
            if (retryAfter) {
              nextEnableTime = Date.now() + retryAfter * 1e3;
              return;
            }
          }
          nextEnableTime = null;
          if (resp.ok) {
            const respJson = await resp.json();
            if (respJson.ok && respJson.result?.message_id)
              sender.update({ message_id: respJson.result.message_id });
          }
        } catch (e) {
          console.error(e);
        }
      };
    }
    const agent = loadChatLLM(context.USER_CONFIG);
    if (agent === null) {
      return await sender.sendPlainText("LLM is not enable");
    }
    const imageDiag = createImageDiagCounter();
    const referenced = message.reply_to_message;
    const quote = message.quote?.text;
    const botReply = referenced && isReplyToThisBot(message, context) ? referenced : void 0;
    const fallback = !quote && ENV.EXTRA_MESSAGE_CONTEXT ? botReply?.text || botReply?.caption : void 0;
    const { text: answer, saveHistory } = await requestChatTurn(params, context, agent, modifier, onStream, imageMode, imageDiag, {
      includeSessionHistory: !referenced && !message.external_reply && !quote,
      inputMessageId: message.message_id,
      reply: botReply ? {
        messageId: botReply.message_id,
        fallback: fallback ? `[回复的机器人消息]
${fallback}` : void 0
      } : void 0
    });
    if (nextEnableTime !== null && nextEnableTime > Date.now()) {
      await new Promise((resolve) => setTimeout(resolve, (nextEnableTime ?? 0) - Date.now()));
    }
    const notices = buildImageNotices(imageDiag, imageExtractFailed);
    const finalAnswer = notices.length > 0 ? `${answer}

${notices.join("\n")}` : answer;
    const previewIds = sender.getSentMessageIds();
    pendingIds.push(...previewIds);
    sender.resetDelivery();
    const response = await sender.sendRichText(finalAnswer);
    replyIds = sender.getSentMessageIds();
    if (response.ok && sender.wasDelivered())
      await saveHistory(replyIds);
    return response;
  } catch (e) {
    console.error("[diag] chatWithMessage 处理失败:", e.message);
    const partialText = typeof e?.partialText === "string" ? e.partialText.trim() : "";
    let errMsg = partialText ? `${partialText}

[生成中断] ${e.message}` : `Error: ${e.message}`;
    if (errMsg.length > 2048 && !partialText) {
      errMsg = errMsg.substring(0, 2048);
    }
    try {
      return partialText ? await sender.sendRichText(errMsg) : await sender.sendPlainText(errMsg);
    } catch (sendError) {
      console.error("Failed to send chat error:", sendError);
      return new Response(errMsg, { status: 500 });
    }
  } finally {
    await saveBotReplyGroup(context, [... new Set([...pendingIds, ...replyIds, ...sender.getSentMessageIds()])]);
  }
}
async function downloadImageBlob(fileId, context) {
  const fileUrl = await extractImageURL(fileId, context);
  if (!fileUrl) {
    throw new Error("无法从 Telegram 获取图片");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 1e4);
  try {
    const res = await fetch(fileUrl.toString(), { signal: controller.signal });
    if (!res.ok)
      throw new Error(`下载图片失败: HTTP ${res.status}`);
    return await res.blob();
  } catch (e) {
    if (controller.signal.aborted)
      throw new Error("下载图片超时");
    throw e;
  } finally {
    clearTimeout(timer);
  }
}
async function extractImageURL(fileId, context) {
  if (!fileId) {
    return null;
  }
  const api = createTelegramBotAPI(context.SHARE_CONTEXT.botToken);
  const GET_FILE_TIMEOUT = 5e3;
  let timeoutID = null;
  try {
    const file = await Promise.race([
      api.getFileWithReturns({ file_id: fileId }),
      new Promise((_, reject) => {
        timeoutID = setTimeout(() => reject(new Error("getFile timeout")), GET_FILE_TIMEOUT);
      })
    ]);
    const filePath = file.result?.file_path;
    if (!filePath) {
      throw new Error("getFile returned no file path");
    }
    return URL.parse(`${ENV.TELEGRAM_API_DOMAIN}/file/bot${context.SHARE_CONTEXT.botToken}/${filePath}`);
  } catch (e) {
    console.error("extractImageURL failed:", e);
    return null;
  } finally {
    if (timeoutID) {
      clearTimeout(timeoutID);
    }
  }
}
const MAX_DOWNLOAD_FILE_SIZE = 20 * 1024 * 1024;
const MAX_THREAD_IMAGES = 4;
function extractImageFileID(message) {
  if (message.photo && message.photo.length > 0) {
    const offset = ENV.TELEGRAM_PHOTO_SIZE_OFFSET;
    const length = message.photo.length;
    const sizeIndex = Math.max(0, Math.min(offset >= 0 ? offset : length + offset, length - 1));
    return message.photo[sizeIndex]?.file_id;
  }
  if (message.document) {
    if (message.document.mime_type?.startsWith("image/") && (!message.document.file_size || message.document.file_size <= MAX_DOWNLOAD_FILE_SIZE)) {
      return message.document.file_id;
    }
    return message.document.thumbnail?.file_id ?? null;
  }
  return null;
}
function extractEditImageFileID(message) {
  const fileId = extractImageFileID(message);
  if (fileId) {
    return fileId;
  }
  const sticker = message.sticker;
  if (sticker && !sticker.is_animated && !sticker.is_video) {
    return sticker.file_id;
  }
  return null;
}
function appendReferencedImageFileIds(referencedMessage, imageFileIds, botId) {
  let fileIds = referencedMessage.media_group_id ? getMediaGroupImageFileIds(referencedMessage.media_group_id, referencedMessage.chat.id, botId) : null;
  if (!fileIds || fileIds.length === 0) {
    const single = extractImageFileID(referencedMessage);
    fileIds = single ? [single] : [];
  }
  const direct = extractImageFileID(referencedMessage);
  for (const id of [...direct ? [direct] : [], ...fileIds]) {
    if (!imageFileIds.includes(id)) {
      imageFileIds.push(id);
    }
  }
}
async function extractUserMessage(message, context, albumMessages = null) {
  debugLog("[diag] ChatHandler 消息提取开始:", {
    hasText: !!(message.text || message.caption),
    hasPhoto: !!message.photo?.length,
    hasReply: !!message.reply_to_message,
    replyHasText: !!(message.reply_to_message?.text || message.reply_to_message?.caption),
    replyHasPhoto: !!message.reply_to_message?.photo?.length
  });
  let text = message.text || message.caption || "";
  const imageFileIds = new Array();
  const ownImageFileId = extractImageFileID(message);
  if (ownImageFileId) {
    imageFileIds.push(ownImageFileId);
  }
  if (albumMessages && albumMessages.length > 0) {
    if (!text) {
      const captioned = albumMessages.find((item) => item.caption || item.text);
      if (captioned) {
        text = captioned.caption || captioned.text || "";
      }
    }
    const groupFileIds = [];
    for (const item of albumMessages) {
      const id = extractImageFileID(item);
      if (id && !groupFileIds.includes(id)) {
        groupFileIds.push(id);
      }
    }
    for (const id of groupFileIds) {
      if (!imageFileIds.includes(id)) {
        imageFileIds.push(id);
      }
    }
    if (message.media_group_id) {
      recordMediaGroupImages(message.media_group_id, groupFileIds, message.chat.id, context.SHARE_CONTEXT.botId);
    }
  } else if (message.media_group_id && ownImageFileId) {
    recordMediaGroupImages(message.media_group_id, [ownImageFileId], message.chat.id, context.SHARE_CONTEXT.botId);
  }
  const referencedMessage = message.reply_to_message;
  const isReplyToBot = isReplyToThisBot(message, context);
  const quote = message.quote?.text;
  let threadHandled = false;
  let quoteInThread = false;
  if (ENV.REPLY_THREAD_CONTEXT && referencedMessage && !isReplyToBot) {
    const botIdStr = `${context.SHARE_CONTEXT.botId}`;
    const thread = collectReplyThread(referencedMessage).filter((item) => !item.from?.is_bot && `${item.from?.id}` !== botIdStr);
    if (thread.length >= 2) {
      if (ENV.EXTRA_MESSAGE_MEDIA_COMPATIBLE.includes("image")) {
        const candidates = [];
        appendReferencedImageFileIds(referencedMessage, candidates, context.SHARE_CONTEXT.botId);
        for (const item of [...thread].reverse()) appendReferencedImageFileIds(item, candidates, context.SHARE_CONTEXT.botId);
        let referencedCount = 0;
        for (const id of candidates) {
          if (imageFileIds.includes(id))
            continue;
          if (referencedCount++ >= MAX_THREAD_IMAGES)
            break;
          imageFileIds.push(id);
        }
      }
      const lines = [];
      for (const item of thread) {
        const selected = item.message_id === referencedMessage.message_id ? quote : void 0;
        quoteInThread ||= !!selected;
        const content = selected || item.text || item.caption || "";
        const fileId = extractImageFileID(item);
        lines.push(`${threadDisplayName(item)}${selected ? "（引用原文）" : ""}: ${content || (fileId ? "[图片]" : "[不支持的内容]")}`);
      }
      text = `${text}
[引用讨论串, 按时间从早到晚]
${lines.join("\n")}`;
      threadHandled = true;
    }
  }
  if (!threadHandled && ENV.EXTRA_MESSAGE_CONTEXT && referencedMessage) {
    const extraText = quote || isReplyToBot ? "" : referencedMessage.text || referencedMessage.caption || "";
    if (extraText) {
      text = `${text}
The following is the referenced context: ${extraText}`;
    }
    if (ENV.EXTRA_MESSAGE_MEDIA_COMPATIBLE.includes("image") && extractImageFileID(referencedMessage)) {
      appendReferencedImageFileIds(referencedMessage, imageFileIds, context.SHARE_CONTEXT.botId);
    }
  } else if (!threadHandled && !text && !quote && referencedMessage && !isReplyToBot) {
    text = referencedMessage.text || referencedMessage.caption || "";
    if (!text && ENV.EXTRA_MESSAGE_MEDIA_COMPATIBLE.includes("image") && extractImageFileID(referencedMessage)) {
      appendReferencedImageFileIds(referencedMessage, imageFileIds, context.SHARE_CONTEXT.botId);
    }
  }
  if (quote && !quoteInThread) {
    text = `${text ? `${text}

` : ""}[引用原文]
${quote}`;
  }
  const hasImage = imageFileIds.length > 0;
  const imageMode = hasImage ? "image" : "none";
  const shouldAttachImage = imageMode !== "none";
  const extractedUrls = shouldAttachImage ? await Promise.all(imageFileIds.map((fileId) => extractImageURL(fileId, context))) : [];
  const urls = extractedUrls.filter((url) => url !== null);
  const imageExtractFailed = extractedUrls.length - urls.length;
  if (!text.trim() && urls.length === 0) {
    throw new Error("Message has no supported text or image content");
  }
  const params = {
    role: "user",
    content: text
  };
  if (urls.length > 0) {
    const contents = new Array();
    if (text) {
      contents.push({ type: "text", text });
    }
    for (const url of urls) {
      contents.push({ type: "image", image: url });
    }
    params.content = contents;
  }
  return { params, imageMode: urls.length > 0 ? imageMode : "none", imageExtractFailed };
}
const INTERPOLATE_LOOP_REGEXP = /\{\{#each(?::(\w+))?\s+(\w+)\s+in\s+([\w.[\]]+)\}\}([\s\S]*?)\{\{\/each(?::\1)?\}\}/g;
const INTERPOLATE_CONDITION_REGEXP = /\{\{#if(?::(\w+))?\s+([\w.[\]]+)\}\}([\s\S]*?)(?:\{\{#else(?::\1)?\}\}([\s\S]*?))?\{\{\/if(?::\1)?\}\}/g;
const INTERPOLATE_VARIABLE_REGEXP = /\{\{([\w.[\]]+)\}\}/g;
function evaluateExpression(expr, localData) {
  if (expr === ".") {
    return localData["."] ?? localData;
  }
  try {
    return expr.split(".").reduce((value, key) => {
      if (key.includes("[") && key.includes("]")) {
        const [arrayKey, indexStr] = key.split("[");
        const indexExpr = indexStr.slice(0, -1);
        let index = Number.parseInt(indexExpr, 10);
        if (Number.isNaN(index)) {
          index = evaluateExpression(indexExpr, localData);
        }
        return value?.[arrayKey]?.[index];
      }
      return value?.[key];
    }, localData);
  } catch (error) {
    console.error(`Error evaluating expression: ${expr}`, error);
    return void 0;
  }
}
function interpolate(template, data, formatter) {
  const processConditional = (condition, trueBlock, falseBlock, localData) => {
    const result = evaluateExpression(condition, localData);
    return result ? trueBlock : falseBlock || "";
  };
  const processLoop = (itemName, arrayExpr, loopContent, localData) => {
    const array = evaluateExpression(arrayExpr, localData);
    if (!Array.isArray(array)) {
      console.warn(`Expression "${arrayExpr}" did not evaluate to an array`);
      return "";
    }
    return array.map((item) => {
      const itemData = { ...localData, [itemName]: item, ".": item };
      return interpolate(loopContent, itemData);
    }).join("");
  };
  const processTemplate = (tmpl, localData) => {
    tmpl = tmpl.replace(INTERPOLATE_LOOP_REGEXP, (_, alias, itemName, arrayExpr, loopContent) => processLoop(itemName, arrayExpr, loopContent, localData));
    tmpl = tmpl.replace(INTERPOLATE_CONDITION_REGEXP, (_, alias, condition, trueBlock, falseBlock) => processConditional(condition, trueBlock, falseBlock, localData));
    return tmpl.replace(INTERPOLATE_VARIABLE_REGEXP, (_, expr) => {
      const value = evaluateExpression(expr, localData);
      if (value === void 0) {
        return `{{${expr}}}`;
      }
      if (formatter) {
        return formatter(value);
      }
      return String(value);
    });
  };
  return processTemplate(template, data);
}
function interpolateObject(obj, data) {
  if (obj === null || obj === void 0) {
    return null;
  }
  if (typeof obj === "string") {
    return interpolate(obj, data);
  }
  if (Array.isArray(obj)) {
    return obj.map((item) => interpolateObject(item, data));
  }
  if (typeof obj === "object") {
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = interpolateObject(value, data);
    }
    return result;
  }
  return obj;
}
async function executeRequest(template, data) {
  const urlRaw = interpolate(template.url, data, encodeURIComponent);
  const url = new URL(urlRaw);
  if (template.query) {
    for (const [key, value] of Object.entries(template.query)) {
      url.searchParams.append(key, interpolate(value, data));
    }
  }
  const method = template.method;
  const headers = Object.fromEntries(
    Object.entries(template.headers || {}).map(([key, value]) => {
      return [key, interpolate(value, data)];
    })
  );
  for (const key of Object.keys(headers)) {
    if (headers[key] === null) {
      delete headers[key];
    }
  }
  let body = null;
  if (template.body) {
    if (template.body.type === "json") {
      body = JSON.stringify(interpolateObject(template.body.content, data));
    } else if (template.body.type === "form") {
      body = new URLSearchParams();
      for (const [key, value] of Object.entries(template.body.content)) {
        body.append(key, interpolate(value, data));
      }
    } else {
      body = interpolate(template.body.content, data);
    }
  }
  const response = await fetch(url, {
    method,
    headers,
    body
  });
  const renderOutput = async (type, temple, response2) => {
    switch (type) {
      case "text":
        return interpolate(temple, await response2.text());
      case "blob":
        throw new Error("Invalid output type");
      case "json":
      default:
        return interpolate(temple, await response2.json());
    }
  };
  if (!response.ok) {
    const content2 = await renderOutput(template.response?.error?.input_type, template.response.error?.output, response);
    return {
      type: template.response.error.output_type,
      content: content2
    };
  }
  if (template.response.content.input_type === "blob") {
    if (template.response.content.output_type !== "image") {
      throw new Error("Invalid output type");
    }
    return {
      type: "image",
      content: await response.blob()
    };
  }
  const content = await renderOutput(template.response.content?.input_type, template.response.content?.output, response);
  return {
    type: template.response.content.output_type,
    content
  };
}
function formatInput(input, type) {
  if (type === "json") {
    return JSON.parse(input);
  } else if (type === "space-separated") {
    return input.trim().split(" ").filter(Boolean);
  } else if (type === "comma-separated") {
    return input.split(",").map((item) => item.trim()).filter(Boolean);
  } else {
    return input;
  }
}
const ADMIN_AUTH_MARK = "admin_only";
const ANONYMOUS_ADMIN_BOT_ID = 1087968824;
function isAnonymousAdminMessage(speakerId, chatType) {
  return speakerId === ANONYMOUS_ADMIN_BOT_ID && isGroupChat(chatType);
}
function isAdminUserId(speakerId) {
  const admins = ENV.ADMIN_USER_IDS;
  if (!admins || admins.length === 0) {
    return null;
  }
  if (speakerId == null) {
    return false;
  }
  return admins.includes(`${speakerId}`);
}
const TELEGRAM_AUTH_CHECKER = {
  adminOnly(chatType) {
    return [ADMIN_AUTH_MARK];
  }
};
function isGroupChat(type) {
  return type === "group" || type === "supergroup";
}
async function loadChatRoleWithContext(chatId, speakerId, context) {
  const { groupAdminsKey } = context.SHARE_CONTEXT;
  if (!groupAdminsKey) {
    return null;
  }
  let groupAdmin = null;
  try {
    groupAdmin = JSON.parse(await ENV.DATABASE.get(groupAdminsKey));
  } catch (e) {
    console.error(e);
  }
  if (groupAdmin === null || !Array.isArray(groupAdmin) || groupAdmin.length === 0) {
    const api = createTelegramBotAPI(context.SHARE_CONTEXT.botToken);
    const result = await api.getChatAdministratorsWithReturns({ chat_id: chatId });
    if (result == null) {
      return null;
    }
    groupAdmin = result.result;
    await ENV.DATABASE.put(
      groupAdminsKey,
      JSON.stringify(groupAdmin),
      { expiration: Date.now() / 1e3 + 120 }
    );
  }
  for (let i = 0; i < groupAdmin.length; i++) {
    const user = groupAdmin[i];
    if (`${user.user?.id}` === `${speakerId}`) {
      return user.status;
    }
  }
  return "member";
}
const SCOPE_WORDS = {
  有码: "censored",
  有碼: "censored",
  骑兵: "censored",
  騎兵: "censored",
  censored: "censored",
  马赛克: "censored",
  馬賽克: "censored",
  无码: "uncensored",
  無碼: "uncensored",
  步兵: "uncensored",
  无修正: "uncensored",
  無修正: "uncensored",
  uncensored: "uncensored",
  fc2: "fc2"
};
const SCOPE_LABEL = {
  censored: "有码",
  uncensored: "无码",
  fc2: "FC2"
};
const REROLL_WORDS =  new Set(["换一个", "换", "再来", "重来", "reroll", "r"]);
const HELP_WORDS =  new Set(["帮助", "help", "?", "？", "-h", "--help"]);
const IGNORED_WORDS =  new Set(["全部", "all", "随便", "随机"]);
function isHelpWord(word) {
  return HELP_WORDS.has(word.trim().replace(/^#+/, "").toLowerCase());
}
function normCode(code) {
  let out = (code ?? "").replace(/[-_\s]/g, "").toLowerCase();
  if (out.startsWith("fc2ppv")) {
    out = `fc2${out.slice(6)}`;
  }
  return out;
}
function extractAvCode(text) {
  if (!text) {
    return null;
  }
  const match = text.match(/\b(?=[\w-]*[A-Z])\w{1,8}(?:[-_]\w{1,8})*[-_]?\d{2,7}\b/i);
  return match ? match[0] : null;
}
function matchCategory(word, library) {
  const target = word.toLowerCase();
  let fallback = null;
  for (const category of library.categories.values()) {
    const names = [category.name, category.raw, ...category.aliases ?? []];
    for (const name of names) {
      if (!name) {
        continue;
      }
      const low = name.toLowerCase();
      if (target === low) {
        return category.name;
      }
      if (fallback === null && (low.includes(target) || target.includes(low))) {
        fallback = category.name;
      }
    }
  }
  return fallback;
}
function parseArgs(parts, library) {
  const args = { scope: null, year: null, tags: [], reroll: false, unknown: [] };
  for (const raw of parts) {
    const word = raw.trim().replace(/^#+/, "").toLowerCase();
    if (!word) {
      continue;
    }
    if (REROLL_WORDS.has(word)) {
      args.reroll = true;
      continue;
    }
    if (/^(?:19|20)\d{2}$/.test(word)) {
      args.year = Number.parseInt(word, 10);
      continue;
    }
    if (SCOPE_WORDS[word]) {
      args.scope = SCOPE_WORDS[word];
      continue;
    }
    if (IGNORED_WORDS.has(word)) {
      continue;
    }
    const category = matchCategory(word, library);
    if (category) {
      args.tags.push(category);
    } else {
      args.unknown.push(raw.trim().replace(/^#+/, ""));
    }
  }
  return args;
}
function findVideos(library, word, limit = 5) {
  const target = normCode(word);
  let hits = library.videos.filter((video) => normCode(video.code) === target);
  if (hits.length === 0) {
    hits = library.videos.filter((video) => target !== "" && normCode(video.code).includes(target));
  }
  if (hits.length === 0 && target.length >= 2) {
    hits = library.videos.filter((video) => (video.actorLinks ?? []).some((actor) => (actor.name ?? "").toLowerCase().includes(target)));
  }
  return hits.sort((a, b) => (b.score ?? 0) - (a.score ?? 0)).slice(0, limit);
}
function hashSeed(text) {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}
function createRandom(seed) {
  let state = seed || 1;
  return () => {
    state ^= state << 13;
    state >>>= 0;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}
function weightedPick(pool, random) {
  const low = Math.min(...pool.map((video) => video.score ?? 0));
  const weights = pool.map((video) => Math.max(1, (video.score ?? 0) - low + 60));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  let ticket = random() * total;
  for (let i = 0; i < pool.length; i += 1) {
    ticket -= weights[i];
    if (ticket <= 0) {
      return pool[i];
    }
  }
  return pool[pool.length - 1];
}
function pickVideo(library, options) {
  const { scope, year, tags, reroll, avoid = null, onlyIds = null } = options;
  const minScore = options.minScore ?? 0;
  const pool = library.videos.filter((video) => {
    if (onlyIds && !onlyIds.has(video.videoId)) {
      return false;
    }
    if (scope && video.scope !== scope) {
      return false;
    }
    if (year && video.year !== year) {
      return false;
    }
    if (tags.length > 0 && !tags.every((tag) => video.tags.includes(tag))) {
      return false;
    }
    return (video.score ?? 0) >= minScore;
  });
  if (pool.length === 0) {
    throw new LookupError("没有符合条件的影片");
  }
  const random = options.random ?? (reroll ? Math.random : createRandom(hashSeed([
    options.today ?? ( new Date()).toISOString().slice(0, 10),
    scope ?? "",
    String(year ?? ""),
    [...tags].sort().join(","),
    onlyIds ? "lucky" : "all"
  ].join("|"))));
  let chosen = weightedPick(pool, random);
  if (avoid !== null) {
    for (let i = 0; i < 30 && chosen.videoId === avoid; i += 1) {
      chosen = weightedPick(pool, random);
    }
  }
  return chosen;
}
class LookupError extends Error {
  constructor(message) {
    super(message);
    this.name = "LookupError";
  }
}
function chooseVideo(library, args, options = { useLuckyPool: true }) {
  const { scope, year } = args;
  const tags = [...args.tags];
  const useLucky = options.useLuckyPool && !scope && !year && tags.length === 0;
  const onlyIds = useLucky && library.luckyIds.size > 0 ? library.luckyIds : null;
  const ladder = [
    { tags, year, note: null }
  ];
  const dropped = [];
  const remaining = [...tags];
  while (remaining.length > 0) {
    dropped.unshift(remaining.pop());
    if (remaining.length > 0) {
      ladder.push({
        tags: [...remaining],
        year,
        note: `加上「${dropped.join("、")}」就没货了，只按「${remaining.join("、")}」筛`
      });
    } else {
      ladder.push({
        tags: [],
        year,
        note: `题材「${dropped.join("、")}」没货，已去掉题材条件`
      });
    }
  }
  if (year) {
    ladder.push({ tags: [], year: null, note: `${year} 年的没货，已放宽到全部年份` });
  }
  const tryLadder = (ids, prefix) => {
    for (const step of ladder) {
      try {
        const video = pickVideo(library, {
          scope,
          year: step.year,
          tags: step.tags,
          reroll: args.reroll,
          avoid: options.avoid ?? null,
          onlyIds: ids,
          minScore: options.minScore,
          today: options.today
        });
        const notes = [prefix, step.note].filter((note) => Boolean(note));
        return { video, note: notes.length > 0 ? notes.join("；") : null };
      } catch (e) {
        if (!(e instanceof LookupError)) {
          throw e;
        }
      }
    }
    return null;
  };
  const picked = tryLadder(onlyIds, null);
  if (picked) {
    return picked;
  }
  if (onlyIds) {
    const fallback = tryLadder(null, "精选池里的片子不在当前片库，已退回全库");
    if (fallback) {
      return fallback;
    }
  }
  throw new LookupError("没有符合条件的影片");
}
const BASE$1 = "https://javranking.cc";
const LOCALE$1 = "zh-hans";
const STOCK_HOST = "javranking.cc";
const MAX_CAPTION = 1024;
const MAX_SYNOPSIS = 110;
function escapeHtml(text) {
  return (text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function clean(text) {
  return escapeHtml(text).replace(/\s+/g, " ").trim();
}
function synopsisLine(text, limit = MAX_SYNOPSIS) {
  const flat = clean(text);
  if (flat.length <= limit) {
    return flat;
  }
  let kept = "";
  for (const sentence of flat.match(/[^。！？!?]+[。！？!?]?/g) ?? []) {
    if (kept.length + sentence.length > limit) {
      break;
    }
    kept += sentence;
  }
  return `${(kept.trim() || flat.slice(0, limit - 1)).trim()}…`;
}
function actors(video, maxActors) {
  const links = video.actorLinks ?? [];
  const female = links.filter((actor) => actor.gender === "female");
  const picked = female.length > 0 ? female : links;
  return picked.slice(0, maxActors).map((actor) => clean(actor.name));
}
function renderCard(video, detail, durations, options, note) {
  const minutes = detail.duration ?? durations.get(video.videoId);
  const lines = [
    `🎬 今天冲哪个 · ${( new Date()).toISOString().slice(0, 10)}`,
    "",
    `${clean(video.code)}｜${clean(video.title)}`
  ];
  if (note) {
    lines.push(`⚠️ ${clean(note)}`);
  }
  if (options.synopsis) {
    lines.push("", `📖 ${synopsisLine(options.synopsis)}`);
  }
  const people = actors(video, options.maxActors);
  if (people.length > 0) {
    lines.push("", `👤 ${people.join(" / ")}`);
  }
  const stats = [];
  if (video.score) {
    stats.push(`💪 战力 ${video.score} 分${video.rank ? `（全站 #${video.rank}）` : ""}`);
  }
  if (video.rating) {
    stats.push(`⭐ ${video.rating} 分${video.ratingCount ? `（${video.ratingCount.toLocaleString("en-US")} 人评价）` : ""}`);
  }
  if (stats.length > 0) {
    lines.push(stats.join(" ｜ "));
  }
  for (const appearance of (video.rankingAppearances ?? []).slice(0, 3)) {
    const year = appearance.year && !String(appearance.name).includes(String(appearance.year)) ? ` ${appearance.year}` : "";
    lines.push(`🏆 ${clean(appearance.name)}${year} #${appearance.position}`);
  }
  const meta = [];
  if (minutes) {
    meta.push(`⏱ ${minutes} 分钟`);
  }
  const scopeText = SCOPE_LABEL[video.scope ?? ""] || clean(video.scope) || "?";
  meta.push(`🏷 ${scopeText}`);
  if (video.releaseDate) {
    meta.push(`📅 ${clean(video.releaseDate)}`);
  }
  lines.push(meta.join(" ｜ "));
  if (video.tags.length > 0) {
    lines.push(`🔖 ${video.tags.slice(0, options.maxTags).map((tag) => clean(tag)).join(" / ")}`);
  }
  const url = `${BASE$1}/${LOCALE$1}/videos/${video.videoId}/`;
  lines.push("", `<a href="${url}">🎬 在线观看 / 磁力</a>`);
  return lines.join("\n");
}
function toStaticCover(url) {
  if (!url.startsWith("http") || url.includes(`//static.${STOCK_HOST}/`)) {
    return url;
  }
  return url.replace(`//${STOCK_HOST}/video/cover/`, `//static.${STOCK_HOST}/video/cover/`);
}
function coverCandidates(video, detail) {
  const raw = [
    video.coverUrl,
    `https://static.${STOCK_HOST}/video/cover/${video.videoId}.webp`,
    `https://static.${STOCK_HOST}/video/og/${video.videoId}.webp`,
    detail.cover,
    detail.shot
  ];
  const out = [];
  for (const url of raw) {
    const fixed = url ? toStaticCover(url) : url;
    if (fixed && fixed.startsWith("http") && !out.includes(fixed)) {
      out.push(fixed);
    }
  }
  return out;
}
function ltxBlock(links) {
  if (links.length === 0) {
    return "";
  }
  const body = links.map((link) => link.includes("`") ? link : `<code>${escapeHtml(link)}</code>`).join("\n");
  return `

📥 LTX 资源（ed2k）
${body}`;
}
function attachLtx(text, links) {
  const block = ltxBlock(links);
  if (!block) {
    return { text, extra: "" };
  }
  if (text.length + block.length <= MAX_CAPTION) {
    return { text: text + block, extra: "" };
  }
  return { text, extra: block.trim() };
}
const BASE = "https://javranking.cc";
const LOCALE = "zh-hans";
const AIRAV_PAGE = "https://airav.io/cn/video?jid=";
const BROWSER_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
  "Accept-Language": "zh-CN,zh;q=0.9"
};
class CloudflareBlockedError extends Error {
  constructor(detail = "") {
    super(`数据源被 Cloudflare 拦截${detail ? ` (${detail})` : ""}`);
    this.name = "CloudflareBlockedError";
  }
}
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
let lastRequestAt = 0;
async function throttle() {
  const wait = lastRequestAt + ENV.AV_REQUEST_DELAY - Date.now();
  if (wait > 0) {
    await sleep(wait);
  }
  lastRequestAt = Date.now();
}
function isChallenge(body) {
  const head = body.slice(0, 2048).toLowerCase();
  return head.includes("just a moment") || head.includes("challenges.cloudflare.com") || head.includes("请稍候");
}
async function request(url, tries = 3) {
  let lastError = null;
  for (let i = 0; i < tries; i += 1) {
    await throttle();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ENV.AV_TIMEOUT * 1e3);
    try {
      const resp = await fetch(url, { headers: BROWSER_HEADERS, signal: controller.signal });
      if (resp.ok) {
        return resp;
      }
      if (resp.status === 403 || resp.status === 429 || resp.status === 503) {
        lastError = new CloudflareBlockedError(`HTTP ${resp.status}`);
      } else {
        lastError = new Error(`HTTP ${resp.status}`);
      }
    } catch (e) {
      lastError = e instanceof Error && e.name === "AbortError" ? new Error("请求超时") : e;
    } finally {
      clearTimeout(timer);
    }
    if (i < tries - 1) {
      await sleep(600 * (i + 1));
    }
  }
  if (lastError instanceof CloudflareBlockedError) {
    throw lastError;
  }
  const detail = lastError instanceof Error ? lastError.message : String(lastError);
  throw new Error(`请求失败: ${url} (${detail})`);
}
async function getText(url, tries = 3) {
  const resp = await request(url, tries);
  const text = await resp.text();
  if (isChallenge(text)) {
    throw new CloudflareBlockedError();
  }
  return text;
}
async function getJson(url, tries = 3) {
  return JSON.parse(await getText(url, tries));
}
function rowsAsObjects(payload) {
  const { cols, videos } = payload ?? {};
  if (!Array.isArray(videos)) {
    return [];
  }
  if (!Array.isArray(cols)) {
    return videos;
  }
  return videos.map((row) => {
    if (!Array.isArray(row)) {
      return row;
    }
    const out = {};
    cols.forEach((col, index) => {
      out[col] = row[index];
    });
    return out;
  });
}
const SCOPE_BY_CODE = { 0: "censored", 1: "uncensored", 2: "fc2" };
function normalizeVideoRow(row) {
  if (typeof row?.videoId === "number") {
    return row;
  }
  const id = Number(row?.id);
  if (!Number.isFinite(id)) {
    return null;
  }
  const date = row.date ?? row.releaseDate;
  const cover = row.cover;
  const coverUrl = typeof cover === "string" ? cover : cover ? `https://static.javranking.cc/video/cover/${id}.webp` : void 0;
  const scope = typeof row.scope === "number" ? SCOPE_BY_CODE[row.scope] : row.scope;
  return {
    videoId: id,
    code: row.code,
    title: row.title,
    score: row.score,
    coverUrl,
    releaseDate: date,
    year: typeof date === "string" && /^\d{4}/.test(date) ? Number(date.slice(0, 4)) : row.year,
    rating: row.rating,
    ratingCount: row.ratingCount,
    scope,
    categoryIds: row.cats ?? row.categoryIds,
    actorLinks: (row.actors ?? row.actorLinks)?.map((actor) => Array.isArray(actor) ? { name: actor[1], slug: actor[0] } : actor)
  };
}
async function loadLibrary() {
  const data = await getJson(`${BASE}/${LOCALE}/filter-index.json`);
  const categories =  new Map();
  const categoryName =  new Map();
  for (const category of data.categories) {
    categories.set(category.id, category);
    categoryName.set(category.id, category.name);
  }
  const ranks =  new Map();
  try {
    const search = await getJson(`${BASE}/${LOCALE}/search-index.json`);
    for (const video of rowsAsObjects(search)) {
      const id = Number(video?.id ?? video?.videoId);
      if (!Number.isFinite(id)) {
        continue;
      }
      ranks.set(id, { rank: video.rank, appearances: video.rankingAppearances ?? [] });
    }
  } catch (e) {
    console.error("[av] 榜单名次合并失败, 将不显示战绩:", e);
  }
  const videos = [];
  for (const row of rowsAsObjects(data)) {
    const raw = normalizeVideoRow(row);
    if (!raw?.coverUrl) {
      continue;
    }
    const meta = ranks.get(raw.videoId);
    videos.push({
      ...raw,
      tags: (raw.categoryIds ?? []).map((id) => categoryName.get(id)).filter((name) => Boolean(name)),
      rank: meta?.rank ?? null,
      rankingAppearances: meta?.appearances ?? []
    });
  }
  const years = [...new Set(videos.map((v) => v.year).filter((y) => typeof y === "number"))].sort((a, b) => b - a);
  return { videos, categories, years, luckyIds:  new Set(), durations:  new Map() };
}
async function fillLuckyPool(library) {
  try {
    const html = await getText(`${BASE}/${LOCALE}/pick/`);
    const matched = html.match(/<script type="application\/json" id="lucky-data">([\s\S]*?)<\/script>/);
    if (!matched) {
      return library;
    }
    const data = JSON.parse(matched[1]);
    const ids =  new Set();
    const durations =  new Map();
    for (const [key, value] of Object.entries(data.videos ?? {})) {
      const id = Number.parseInt(key, 10);
      if (!Number.isFinite(id)) {
        continue;
      }
      ids.add(id);
      if (value?.durationMinutes) {
        durations.set(id, value.durationMinutes);
      }
    }
    library.luckyIds = ids;
    library.durations = durations;
  } catch (e) {
    console.error("[av] 精选池拉取失败, 默认推荐退化为全库:", e);
  }
  return library;
}
function parseIsoDuration(value) {
  if (!value) {
    return void 0;
  }
  const matched = value.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!matched) {
    return void 0;
  }
  const [, day, hour, minute, second] = matched;
  const total = Number(day ?? 0) * 1440 + Number(hour ?? 0) * 60 + Number(minute ?? 0) + Math.round(Number(second ?? 0) / 60);
  return total > 0 ? total : void 0;
}
async function fetchDetail(videoId) {
  try {
    const html = await getText(`${BASE}/${LOCALE}/videos/${videoId}/`);
    const detail = {};
    const ld = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
    if (ld) {
      try {
        const json = JSON.parse(ld[1]);
        detail.duration = parseIsoDuration(json.duration);
        detail.cover = Array.isArray(json.image) ? json.image[0] : json.image;
      } catch (e) {
        console.error("[av] 详情页 JSON-LD 解析失败:", e);
      }
    }
    const shots = html.match(/https?:\/\/[^"'\s]+\/samples\/[^"'\s]+\.jpg/g);
    detail.shot = shots?.[0];
    return detail;
  } catch (e) {
    console.error(`[av] 详情页 ${videoId} 没拉到, 这张卡片少几行字:`, e);
    return {};
  }
}
function textOf(fragment) {
  return fragment.replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
}
async function fetchSynopsis(code) {
  try {
    const html = await getText(`${AIRAV_PAGE}${encodeURIComponent(code)}`);
    const titleMatched = html.match(/<h1>([\s\S]*?)<\/h1>/);
    const bodyMatched = html.match(/<p class="my-3">([\s\S]*?)<\/p>/);
    if (!bodyMatched) {
      return null;
    }
    const title = titleMatched ? textOf(titleMatched[1]) : "";
    const text = textOf(bodyMatched[1]);
    return synopsisUsable(title, text) ? text : null;
  } catch (e) {
    console.error(`[av] ${code} 剧情没抓到:`, e);
    return null;
  }
}
function synopsisUsable(title, text, minLength = 40) {
  if (text.length < minLength || title && text.includes(title)) {
    return false;
  }
  return !["破坏版", "破壞版", "破解"].some((word) => title.includes(word));
}
const LAST_PICK =  new Map();
const MAX_COVER_BYTES = 10 * 1024 * 1024;
const COVER_FETCH_TIMEOUT_MS = 1e4;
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
class AvCommandHandler {
  command = "/av";
  scopes = ["all_private_chats", "all_group_chats"];
  pending = {};
  handle = async (message, subcommand, context) => {
    const sender = MessageSender.forCommand(context, message);
    const parts = subcommand.trim().split(/\s+/).filter(Boolean);
    if (parts.some((part) => isHelpWord(part))) {
      return this.sendText(sender, message, HELP_TEXT);
    }
    if (parts.length === 0) {
      const repliedCode = extractAvCode(message.quote?.text) ?? extractAvCode(message.reply_to_message?.text) ?? extractAvCode(message.reply_to_message?.caption);
      if (repliedCode) {
        parts.push(repliedCode);
      }
    }
    let library;
    try {
      library = await fillLuckyPool(await loadLibrary());
    } catch (e) {
      if (e instanceof CloudflareBlockedError) {
        return this.sendText(
          sender,
          message,
          "🚧 数据源被 Cloudflare 拦了（数据每次现拉，没有本地快照可用）。\n等一会儿再试，或换个网络环境。"
        );
      }
      console.error("[av] 索引加载失败:", e);
      return this.sendText(sender, message, "📛 片库索引拉取失败，稍后再试。");
    }
    const args = parseArgs(parts, library);
    let video;
    let note = null;
    if (args.unknown.length > 0) {
      const hits = findVideos(library, args.unknown[0]);
      if (hits.length === 0) {
        return this.sendText(sender, message, `🔍 没找到：${args.unknown.join("、")}
番号 / 演员名都没匹配上，试试 /av 帮助`);
      }
      video = hits[0];
      if (hits.length > 1) {
        note = `「${args.unknown[0]}」匹配到 ${hits.length} 部，给了战力最高的一部`;
      }
    } else {
      const chatId = message.chat.id;
      const avoid = args.reroll ? LAST_PICK.get(chatId) ?? null : null;
      try {
        const result = chooseVideo(library, args, {
          avoid,
          useLuckyPool: ENV.AV_USE_LUCKY_POOL,
          minScore: ENV.AV_MIN_SCORE
        });
        video = result.video;
        note = result.note;
      } catch (e) {
        if (e instanceof LookupError) {
          return this.sendText(sender, message, "🙈 没找到符合条件的影片，换个年份或题材试试。");
        }
        throw e;
      }
    }
    LAST_PICK.set(message.chat.id, video.videoId);
    const detail = await fetchDetail(video.videoId);
    let synopsis = null;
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
      synopsis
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
  async sendCard(sender, message, video, detail, text) {
    const tooLong = text.length > MAX_CAPTION;
    const spoiler = ENV.AV_SPOILER;
    for (const url of coverCandidates(video, detail)) {
      const photos = [];
      if (spoiler) {
        const blob = await this.fetchCover(url);
        if (blob) {
          photos.push(blob);
        }
      }
      photos.push(url);
      for (const photo of photos) {
        let resp;
        try {
          resp = await sender.sendPhoto(photo, {
            caption: tooLong ? void 0 : text,
            parseMode: "HTML",
            hasSpoiler: spoiler
          });
        } catch (e) {
          console.error(`[av] 封面请求异常, 换下一张: ${url}`, e);
          continue;
        }
        if (resp.ok) {
          return tooLong ? this.deliverText(sender, message, text) : resp;
        }
        console.error(`[av] 封面发不出去(${resp.status}), 换下一张: ${url}`, await bodySnippet(resp));
      }
    }
    return this.deliverText(sender, message, text);
  }
  async fetchCover(url) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), COVER_FETCH_TIMEOUT_MS);
    try {
      const resp = await fetch(url, { signal: controller.signal });
      if (!resp.ok) {
        console.error(`[av] 封面下载失败(${resp.status}), 回退 URL: ${url}`);
        return null;
      }
      const blob = await resp.blob();
      const type = blob.type || resp.headers.get("content-type") || "";
      if (blob.size === 0 || blob.size > MAX_COVER_BYTES || type && !type.startsWith("image/")) {
        console.error(`[av] 封面不是可用图片(${type || "unknown"}, ${blob.size}B), 回退 URL: ${url}`);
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
  async deliverText(sender, message, text) {
    const resp = await this.trySend(() => this.sendText(sender, message, text), "HTML");
    if (resp?.ok) {
      return resp;
    }
    if (resp) {
      console.error(`[av] 卡片(HTML)发送失败(${resp.status}), 退到纯文本:`, await bodySnippet(resp));
    }
    const plain = await this.trySend(() => this.sendPlain(sender, message, stripTags(text)), "纯文本");
    if (plain?.ok) {
      return plain;
    }
    if (plain) {
      console.error(`[av] 卡片(纯文本)仍然失败(${plain.status}):`, await bodySnippet(plain));
    }
    return new Response(JSON.stringify({ ok: false, description: "card not delivered" }), { status: 502 });
  }
  async trySend(run, label) {
    try {
      return await run();
    } catch (e) {
      console.error(`[av] 卡片(${label})请求异常:`, e);
      return null;
    }
  }
  sendText(sender, message, text) {
    return sender.sendRawMessage({
      chat_id: message.chat.id,
      message_thread_id: message.message_thread_id,
      text,
      parse_mode: "HTML"
    });
  }
  sendPlain(sender, message, text) {
    return sender.sendRawMessage({
      chat_id: message.chat.id,
      message_thread_id: message.message_thread_id,
      text
    });
  }
}
async function bodySnippet(resp, limit = 200) {
  try {
    const body = await resp.clone().text();
    return body.replace(/\s+/g, " ").trim().slice(0, limit);
  } catch {
    return "";
  }
}
function stripTags(text) {
  return text.replace(/<[^>]+>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, String.fromCharCode(39)).replace(/&amp;/g, "&");
}
class DotAvCommandHandler {
  command = ".av";
  scopes = [];
  pending = {};
  handle = new AvCommandHandler().handle;
}
function matchesCommand(text, command) {
  return text === command || text.startsWith(command) && /^\s/.test(text.slice(command.length));
}
function parseCommand(text) {
  const value = text.trim();
  const boundary = value.search(/\s/);
  const head = boundary < 0 ? value : value.slice(0, boundary);
  const match = head.match(/^([/.][^\s@]+)(?:@(\S+))?$/);
  if (!match) {
    return null;
  }
  return { command: match[1], suffix: match[2], args: boundary < 0 ? "" : value.slice(boundary).trim() };
}
function keyOf(context, chatId, messageId) {
  return `generated-image:${context.SHARE_CONTEXT.botId}:${chatId}:${messageId}`;
}
async function recordGeneratedImage(response, message, context) {
  try {
    const body = await response.clone().json();
    if (response.ok && body.ok && body.result?.message_id) {
      await ENV.DATABASE.put(keyOf(context, message.chat.id, body.result.message_id), "1");
    }
  } catch (e) {
    console.error("[image] 无法登记生成图:", e);
  }
}
async function isGeneratedImage(message, context) {
  try {
    return await ENV.DATABASE.get(keyOf(context, message.chat.id, message.message_id)) === "1";
  } catch (e) {
    console.error("[image] 无法核对生成图来源:", e);
    return false;
  }
}
const MAX_EDIT_INPUT_IMAGES = 16;
function isDynamicMedia(message) {
  return !!(message.animation || message.sticker && (message.sticker.is_animated || message.sticker.is_video));
}
async function collectEditImageSource(message, context) {
  const fileIds = [];
  let dynamicMedia = false;
  const push = (fileId) => {
    if (fileId && !fileIds.includes(fileId)) {
      fileIds.push(fileId);
    }
  };
  if (message.media_group_id) {
    const group = context.albumMessages ?? await collectMediaGroup(message);
    for (const item of group) {
      if (isDynamicMedia(item)) {
        dynamicMedia = true;
      }
      push(extractEditImageFileID(item));
    }
    const cachedFileIds = getMediaGroupImageFileIds(message.media_group_id, message.chat.id, context.SHARE_CONTEXT.botId);
    if (cachedFileIds) {
      for (const fileId of cachedFileIds) {
        push(fileId);
      }
    }
  }
  if (fileIds.length === 0) {
    if (isDynamicMedia(message)) {
      dynamicMedia = true;
    }
    push(extractEditImageFileID(message));
  }
  const replied = message.reply_to_message;
  if (fileIds.length === 0 && replied) {
    if (isDynamicMedia(replied)) {
      dynamicMedia = true;
    }
    push(extractEditImageFileID(replied));
    const groupFileIds = replied.media_group_id ? getMediaGroupImageFileIds(replied.media_group_id, replied.chat.id, context.SHARE_CONTEXT.botId) : null;
    for (const fileId of groupFileIds ?? []) push(fileId);
  }
  return { fileIds: fileIds.slice(0, MAX_EDIT_INPUT_IMAGES), dynamicMedia };
}
class ImgCommandHandler {
  command = "/img";
  scopes = ["all_private_chats"];
  pending = { action: "upload_photo" };
  handle = async (message, subcommand, context) => {
    const sender = MessageSender.forCommand(context, message);
    if (!context.USER_CONFIG.IMAGE_API_BASE || !context.USER_CONFIG.IMAGE_API_KEY) {
      return sender.sendPlainText("ERROR: Image function is disabled, please configure IMAGE_API_BASE and IMAGE_API_KEY");
    }
    if (!subcommand) {
      const used = (message.text || message.caption || "").trim().split(/\s+/)[0] || "/img";
      const hint = used === "/img" ? ENV.I18N.command.help.img : ENV.I18N.command.help.img.split("/img").join(used);
      return sender.sendPlainText(hint);
    }
    try {
      const imageAgent = loadImageGen(context.USER_CONFIG);
      if (!imageAgent) {
        return sender.sendPlainText("ERROR: No available image model");
      }
      const { fileIds, dynamicMedia } = await collectEditImageSource(message, context);
      if (dynamicMedia && fileIds.length === 0) {
        return sender.sendPlainText("ERROR: 动态表情包/动图暂不支持直接修改，请截图或转为静态图片后再试");
      }
      const blobs = await Promise.all(fileIds.map((fileId) => downloadImageBlob(fileId, context)));
      const inputImage = blobs.length === 0 ? void 0 : blobs.length === 1 ? blobs[0] : blobs;
      debugLog("[diag] 生图底图:", { count: blobs.length, dynamicMedia });
      const result = await imageAgent.request(subcommand, context.USER_CONFIG, inputImage);
      const response = await sender.sendPhoto(result);
      await recordGeneratedImage(response, message, context);
      return response;
    } catch (e) {
      return sender.sendPlainText(`ERROR: ${e.message}`);
    }
  };
}
class GenerateImageCommandHandler {
  command = ".生图";
  scopes = [];
  pending = { action: "upload_photo" };
  handle = new ImgCommandHandler().handle;
}
class HelpCommandHandler {
  command = "/help";
  scopes = ["all_private_chats"];
  handle = async (message, subcommand, context) => {
    const sender = MessageSender.forCommand(context, message);
    const speakerId = message.from?.id || message.chat.id;
    const isAdmin = isAdminUserId(speakerId) === true;
    const adminCommands =  new Set(["/version", "/system", "/models", "/imgmodels", "/echo"]);
    let helpMsg = `${ENV.I18N.command.help.summary}
`;
    for (const [k, v] of Object.entries(ENV.I18N.command.help)) {
      if (k === "summary") {
        continue;
      }
      if (!isAdmin && adminCommands.has(`/${k}`)) {
        continue;
      }
      const name = k.startsWith(".") ? k : `/${k}`;
      helpMsg += `${name}：${v}
`;
    }
    for (const [k, v] of Object.entries(ENV.CUSTOM_COMMAND)) {
      if (v.description) {
        helpMsg += `${k}：${v.description}
`;
      }
    }
    for (const [k, v] of Object.entries(ENV.PLUGINS_COMMAND)) {
      if (v.description) {
        helpMsg += `${k}：${v.description}
`;
      }
    }
    return sender.sendPlainText(helpMsg);
  };
}
class BaseNewCommandHandler {
  static async handle(showID, message, subcommand, context) {
    await resetChatHistory(context.SHARE_CONTEXT.chatHistoryKey, context.requestStartedAt, message.message_id);
    const text = ENV.I18N.command.new.new_chat_start + (showID ? `(${message.chat.id})` : "");
    const params = {
      chat_id: message.chat.id,
      text,
      ...message.message_thread_id ? { message_thread_id: message.message_thread_id } : {}
    };
    if (ENV.SHOW_REPLY_BUTTON && !isGroupChat(message.chat.type)) {
      params.reply_markup = {
        keyboard: [[{ text: "/new" }, { text: "/clear" }]],
        selective: true,
        resize_keyboard: true,
        one_time_keyboard: false
      };
    } else {
      params.reply_markup = {
        remove_keyboard: true,
        selective: true
      };
    }
    return createTelegramBotAPI(context.SHARE_CONTEXT.botToken).sendMessage(params);
  }
}
class NewCommandHandler extends BaseNewCommandHandler {
  command = "/new";
  scopes = ["all_private_chats"];
  handle = async (message, subcommand, context) => {
    return BaseNewCommandHandler.handle(false, message, subcommand, context);
  };
}
class StartCommandHandler extends BaseNewCommandHandler {
  command = "/start";
  scopes = ["all_private_chats"];
  handle = async (message, subcommand, context) => {
    return BaseNewCommandHandler.handle(true, message, subcommand, context);
  };
}
class VersionCommandHandler {
  command = "/version";
  scopes = [];
  adminOnly = true;
  handle = async (message, subcommand, context) => {
    const sender = MessageSender.forCommand(context, message);
    const current = {
      ts: ENV.BUILD_TIMESTAMP,
      sha: ENV.BUILD_VERSION
    };
    try {
      const info = `https://raw.githubusercontent.com/TBXark/ChatGPT-Telegram-Workers/${ENV.UPDATE_BRANCH}/dist/buildinfo.json`;
      const online = await fetch(info).then((r) => r.json());
      const timeFormat = (ts) => {
        return new Date(ts * 1e3).toLocaleString("en-US", {});
      };
      if (current.ts < online.ts) {
        const text = `New version detected: ${online.sha}(${timeFormat(online.ts)})
Current version: ${current.sha}(${timeFormat(current.ts)})`;
        return sender.sendPlainText(text);
      } else {
        const text = `Current version: ${current.sha}(${timeFormat(current.ts)}) is up to date`;
        return sender.sendPlainText(text);
      }
    } catch (e) {
      return sender.sendPlainText(`ERROR: ${e.message}`);
    }
  };
}
class SystemCommandHandler {
  command = "/system";
  scopes = [];
  adminOnly = true;
  handle = async (message, subcommand, context) => {
    const sender = MessageSender.forCommand(context, message);
    const chatAgent = loadChatLLM(context.USER_CONFIG);
    const imageAgent = loadImageGen(context.USER_CONFIG);
    const agent = {
      AI_PROVIDER: chatAgent?.name,
      [chatAgent?.modelKey || "AI_PROVIDER_NOT_FOUND"]: chatAgent?.model(context.USER_CONFIG),
      AI_IMAGE_PROVIDER: imageAgent?.name,
      [imageAgent?.modelKey || "AI_IMAGE_PROVIDER_NOT_FOUND"]: imageAgent?.model(context.USER_CONFIG)
    };
    let msg = `<strong>AGENT</strong><pre>${JSON.stringify(agent, null, 2)}</pre>`;
    if (ENV.DEV_MODE) {
      const config = ConfigMerger.trim(context.USER_CONFIG, ENV.LOCK_USER_CONFIG_KEYS);
      msg += `

<strong>USER_CONFIG</strong><pre>${JSON.stringify(config, null, 2)}</pre>`;
      const secretsSuffix = ["_API_KEY", "_TOKEN", "_ACCOUNT_ID"];
      for (const key of Object.keys(context.USER_CONFIG)) {
        if (secretsSuffix.some((suffix) => key.endsWith(suffix))) {
          context.USER_CONFIG[key] = "******";
        }
      }
      msg += `

<strong>CHAT_CONTEXT</strong><pre>${JSON.stringify(sender.context || {}, null, 2)}</pre>`;
      const shareCtx = { ...context.SHARE_CONTEXT, botToken: "******" };
      msg += `

<strong>SHARE_CONTEXT</strong><pre>${JSON.stringify(shareCtx, null, 2)}</pre>`;
    }
    return sender.sendRichText(msg, "HTML");
  };
}
class ChatCommandHandler {
  command = "/chat";
  scopes = [];
  pending = false;
  handle = async (message, subcommand, context) => {
    if (!subcommand) {
      const sender = MessageSender.forCommand(context, message);
      return sender.sendPlainText("Usage: /chat <your message>");
    }
    const { params, imageMode, imageExtractFailed } = await extractUserMessage({ ...message, text: subcommand }, context, context.albumMessages);
    return chatWithMessage(message, params, context, null, imageMode, imageExtractFailed);
  };
}
const DELETE_MESSAGES_BATCH_SIZE = 100;
const DELETE_MESSAGES_MAX_WAIT_S = 5;
function isGoneDescription(description) {
  if (!description) {
    return false;
  }
  const text = description.toLowerCase();
  return text.includes("message to delete not found") || text.includes("message is not found") || text.includes("message can't be deleted") || text.includes("message cannot be deleted");
}
function normalizeMessageIdGroups(groups) {
  if (!Array.isArray(groups)) {
    return [];
  }
  const result = [];
  for (const group of groups) {
    if (!Array.isArray(group)) {
      continue;
    }
    const ids = group.map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0);
    if (ids.length > 0) {
      result.push(ids);
    }
  }
  return result;
}
function sleepSeconds(seconds) {
  const wait = Math.min(Math.max(seconds, 0.1), DELETE_MESSAGES_MAX_WAIT_S);
  return new Promise((resolve) => setTimeout(resolve, wait * 1e3));
}
async function deleteOneMessage(api, chatId, messageId) {
  try {
    const resp = await api.deleteMessage({ chat_id: chatId, message_id: messageId });
    const body = await resp.clone().json().catch(() => null);
    if (body?.ok) {
      return true;
    }
    if (isGoneDescription(body?.description)) {
      return true;
    }
    console.error(`[clear] deleteMessage 失败 ${messageId} (${resp.status}): ${body?.description ?? "no json body"}`);
    return false;
  } catch (e) {
    console.error(`[clear] deleteMessage 异常 ${messageId}:`, e);
    return false;
  }
}
async function deleteBotMessages(api, chatId, ids) {
  const gone =  new Set();
  const failed =  new Set();
  for (let i = 0; i < ids.length; i += DELETE_MESSAGES_BATCH_SIZE) {
    const chunk = ids.slice(i, i + DELETE_MESSAGES_BATCH_SIZE);
    let batchOK = false;
    try {
      const resp = await api.deleteMessages({ chat_id: chatId, message_ids: chunk });
      const body = await resp.clone().json().catch(() => null);
      batchOK = body?.ok === true;
      if (!batchOK) {
        console.error(`[clear] deleteMessages 失败 (${resp.status}): ${body?.description ?? "no json body"}, 回退逐条删除 ${chunk.length} 条`);
        if (resp.status === 429) {
          await sleepSeconds(body?.parameters?.retry_after ?? 1);
        }
      }
    } catch (e) {
      console.error("[clear] deleteMessages 异常, 回退逐条删除:", e);
    }
    if (batchOK) {
      chunk.forEach((id) => gone.add(id));
      continue;
    }
    for (const id of chunk) {
      if (await deleteOneMessage(api, chatId, id)) {
        gone.add(id);
      } else {
        failed.add(id);
      }
    }
  }
  return { gone, failed };
}
class ClearCommandHandler {
  command = "/clear";
  scopes = ["all_private_chats"];
  handle = async (message, subcommand, context) => {
    const sender = MessageSender.forCommand(context, message);
    const chatId = message.chat.id;
    const speakerId = message.from?.id;
    const chatType = message.chat.type;
    let allowed = isAdminUserId(speakerId) === true || isAnonymousAdminMessage(speakerId, chatType);
    let role = null;
    if (!allowed && speakerId != null && isGroupChat(chatType)) {
      role = await loadChatRoleWithContext(chatId, speakerId, context);
      allowed = role === "administrator" || role === "creator";
    }
    if (!allowed) {
      console.error("[clear] permission denied", {
        speakerId: speakerId ?? null,
        chatType,
        chatId,
        adminIds: ENV.ADMIN_USER_IDS,
        isAdmin: isAdminUserId(speakerId),
        isAnonymous: isAnonymousAdminMessage(speakerId, chatType),
        role
      });
      return sender.sendPlainText("ERROR: Permission denied, admin only");
    }
    try {
      const groups = normalizeMessageIdGroups(await listBotReplyGroups(context));
      const clearAll = subcommand.trim() === "all";
      if (groups.length === 0 && !(clearAll && ENV.CLEAR_ALSO_RESETS_HISTORY)) {
        return sender.sendPlainText("No bot messages recorded to clear");
      }
      const toDelete = [];
      if (clearAll) {
        for (const group of groups) {
          toDelete.push(...group);
        }
      } else if (subcommand.trim()) {
        const n = /^\d+$/.test(subcommand.trim()) ? Number(subcommand.trim()) : Number.NaN;
        if (!Number.isSafeInteger(n) || n <= 0) {
          return sender.sendPlainText("Usage: /clear [N|all], or reply to a bot message to clear it");
        }
        const flat = [];
        for (const group of groups) {
          flat.push(...group);
        }
        const unique = [...new Set(flat)].sort((a, b) => a - b);
        toDelete.push(...unique.slice(-n));
      } else if (message.reply_to_message) {
        const replyId = message.reply_to_message.message_id;
        let found = false;
        for (const group of groups) {
          if (group.includes(replyId)) {
            toDelete.push(...group);
            found = true;
          }
        }
        if (!found) {
          return sender.sendPlainText("Replied message is not a recorded bot reply");
        }
      } else {
        return sender.sendPlainText("Usage: /clear [N|all], or reply to a bot message to clear it");
      }
      if (ENV.CLEAR_ALSO_RESETS_HISTORY) {
        await resetChatHistory(context.SHARE_CONTEXT.chatHistoryKey, context.requestStartedAt, message.message_id).catch((error) => console.error("[clear] 重置历史失败:", error));
      }
      const api = createTelegramBotAPI(context.SHARE_CONTEXT.botToken);
      const uniqueIds = [...new Set(toDelete)];
      const { gone, failed } = await deleteBotMessages(api, chatId, uniqueIds);
      debugLog(`[diag] clear 删除完成: 成功 ${gone.size}/${uniqueIds.length}, 失败 ${failed.size}, key=${context.SHARE_CONTEXT.chatHistoryKey}`);
      if (gone.size > 0) {
        await removeBotReplyMessages(context, [...gone]);
      }
      await deleteOneMessage(api, chatId, message.message_id);
      return new Response(null, { status: 200 });
    } catch (e) {
      return sender.sendPlainText(`ERROR: ${e.message}`);
    }
  };
}
class ModelsCommandHandler {
  command = "/models";
  scopes = [];
  adminOnly = true;
  needAuth = TELEGRAM_AUTH_CHECKER.adminOnly;
  handle = async (message, subcommand, context) => {
    const sender = MessageSender.forCommand(context, message);
    const chatAgent = loadChatLLM(context.USER_CONFIG);
    const text = `${chatAgent?.name || "Nan"} | ${chatAgent?.model(context.USER_CONFIG) || "Nan"}`;
    const params = {
      chat_id: message.chat.id,
      text,
      reply_markup: {
        inline_keyboard: [[
          {
            text: ENV.I18N.callback_query.open_model_list,
            callback_data: "al:"
          }
        ]]
      }
    };
    return sender.sendRawMessage(params);
  };
}
class ImgModelsCommandHandler {
  command = "/imgmodels";
  scopes = [];
  adminOnly = true;
  needAuth = TELEGRAM_AUTH_CHECKER.adminOnly;
  handle = async (message, subcommand, context) => {
    const sender = MessageSender.forCommand(context, message);
    const imageAgent = loadImageGen(context.USER_CONFIG);
    if (!imageAgent) {
      return sender.sendPlainText("ERROR: Image function is disabled, please configure IMAGE_API_BASE and IMAGE_API_KEY");
    }
    const text = `${imageAgent?.name || "Nan"} | ${imageAgent?.model(context.USER_CONFIG) || "Nan"}`;
    const params = {
      chat_id: message.chat.id,
      text,
      reply_markup: {
        inline_keyboard: [[
          {
            text: ENV.I18N.callback_query.open_model_list,
            callback_data: "ial:"
          }
        ]]
      }
    };
    return sender.sendRawMessage(params);
  };
}
class EchoCommandHandler {
  command = "/echo";
  adminOnly = true;
  needAuth = TELEGRAM_AUTH_CHECKER.adminOnly;
  handle = (message, subcommand, context) => {
    let msg = "<pre>";
    msg += JSON.stringify({ message }, null, 2);
    msg += "</pre>";
    return MessageSender.forCommand(context, message).sendRichText(msg, "HTML");
  };
}
const SYSTEM_COMMANDS = [
  new StartCommandHandler(),
  new NewCommandHandler(),
  new ChatCommandHandler(),
  new ImgCommandHandler(),
  new GenerateImageCommandHandler(),
  new VersionCommandHandler(),
  new SystemCommandHandler(),
  new ModelsCommandHandler(),
  new ImgModelsCommandHandler(),
  new AvCommandHandler(),
  new DotAvCommandHandler(),
  new HelpCommandHandler(),
  new ClearCommandHandler()
];
function knownCommands() {
  const set =  new Set();
  for (const cmd of SYSTEM_COMMANDS) {
    set.add(cmd.command);
  }
  for (const key in ENV.CUSTOM_COMMAND) {
    set.add(key);
  }
  for (const key in ENV.PLUGINS_COMMAND) {
    set.add(key);
  }
  return set;
}
async function handleSystemCommand(message, raw, command, context) {
  const sender = MessageSender.forCommand(context, message);
  try {
    const chatId = message.chat.id;
    const speakerId = message.from?.id || chatId;
    const chatType = message.chat.type;
    if (command.needAuth) {
      const roleList = command.needAuth(chatType);
      if (roleList) {
        let allowed = false;
        if (roleList.includes(ADMIN_AUTH_MARK)) {
          const isAdmin = isAdminUserId(speakerId);
          if (isAdmin === true || isAnonymousAdminMessage(speakerId, chatType)) {
            allowed = true;
          } else if (isAdmin === false) {
            console.error("[auth] admin check failed", { speakerId, chatId, chatType, isAdmin, adminIds: ENV.ADMIN_USER_IDS });
            return sender.sendPlainText("ERROR: Permission denied, admin only");
          } else {
            if (!isGroupChat(chatType)) {
              return sender.sendPlainText("ERROR: Permission denied, admin only");
            }
            const chatRole = await loadChatRoleWithContext(chatId, speakerId, context);
            if (chatRole === null) {
              return sender.sendPlainText("ERROR: Get chat role failed");
            }
            if (chatRole !== "administrator" && chatRole !== "creator") {
              return sender.sendPlainText("ERROR: Permission denied, admin only");
            }
            allowed = true;
          }
        } else {
          const chatRole = await loadChatRoleWithContext(chatId, speakerId, context);
          if (chatRole === null) {
            return sender.sendPlainText("ERROR: Get chat role failed");
          }
          if (!roleList.includes(chatRole)) {
            return sender.sendPlainText(`ERROR: Permission denied, need ${roleList.join(" or ")}`);
          }
          allowed = true;
        }
        if (!allowed) {
          return sender.sendPlainText("ERROR: Permission denied");
        }
      }
    }
  } catch (e) {
    return sender.sendPlainText(`ERROR: ${e.message}`);
  }
  const subcommand = raw.substring(command.command.length).trim();
  try {
    return await withPending(
      sender,
      message,
      () => command.handle(message, subcommand, context),
      command.pending ?? false,
      context
    );
  } catch (e) {
    return sender.sendPlainText(`ERROR: ${e.message}`);
  }
}
async function handlePluginCommand(message, command, raw, template, context) {
  const sender = MessageSender.forCommand(context, message);
  try {
    const subcommand = raw.substring(command.length).trim();
    if (template.input?.required && !subcommand) {
      throw new Error("Missing required input");
    }
    const DATA = formatInput(subcommand, template.input?.type);
    return await withPending(sender, message, async () => {
      const { type, content } = await executeRequest(template, {
        DATA,
        ENV: ENV.PLUGINS_ENV
      });
      switch (type) {
        case "image":
          return sender.sendPhoto(content);
        case "html":
          return sender.sendRichText(content, "HTML");
        case "markdown":
          return sender.sendRichText(content, "Markdown");
        case "text":
        default:
          return sender.sendPlainText(content);
      }
    }, {}, context);
  } catch (e) {
    const help = ENV.PLUGINS_COMMAND[command].description;
    return sender.sendPlainText(`ERROR: ${e.message}${help ? `
${help}` : ""}`);
  }
}
async function handleCommandMessage(message, context) {
  let text = (message.text || message.caption || "").trim();
  context.commandReplyIds =  new Set();
  const parsed = parseCommand(text);
  if (parsed?.suffix) {
    let name = context.SHARE_CONTEXT.botName;
    if (!name)
      name = (await createTelegramBotAPI(context.SHARE_CONTEXT.botToken).getMeWithReturns()).result.username || null;
    if (!name || parsed.suffix.toLowerCase() !== name.toLowerCase())
      return new Response(null, { status: 200 });
    text = parsed.command + (parsed.args ? ` ${parsed.args}` : "");
    if (message.text) {
      message.text = text;
    } else {
      message.caption = text;
    }
  }
  if (ENV.CUSTOM_COMMAND[text]) {
    text = ENV.CUSTOM_COMMAND[text].value;
  }
  if (ENV.DEV_MODE) {
    SYSTEM_COMMANDS.push(new EchoCommandHandler());
  }
  for (const key in ENV.PLUGINS_COMMAND) {
    if (matchesCommand(text, key)) {
      let template = ENV.PLUGINS_COMMAND[key].value.trim();
      if (template.startsWith("http")) {
        template = await fetch(template).then((r) => r.text());
      }
      try {
        const resp = await handlePluginCommand(message, key, text, JSON.parse(template), context);
        await recordCommandReply(resp, context);
        return resp;
      } finally {
        await saveBotReplyGroup(context, [...context.commandReplyIds]);
      }
    }
  }
  for (const cmd of SYSTEM_COMMANDS) {
    if (matchesCommand(text, cmd.command)) {
      try {
        const resp = await handleSystemCommand(message, text, cmd, context);
        if (cmd.command !== "/chat")
          await recordCommandReply(resp, context);
        return resp;
      } finally {
        await saveBotReplyGroup(context, [...context.commandReplyIds]);
      }
    }
  }
  return null;
}
async function recordCommandReply(resp, context) {
  try {
    const json = await resp.clone().json();
    if (json?.ok && json.result?.message_id) {
      context.commandReplyIds?.add(json.result.message_id);
    }
  } catch {
  }
}
function commandsBindScope() {
  const scopeCommandMap = {
    all_private_chats: [],
    all_group_chats: [],
    all_chat_administrators: []
  };
  for (const cmd of SYSTEM_COMMANDS) {
    if (ENV.HIDE_COMMAND_BUTTONS.includes(cmd.command)) {
      continue;
    }
    if (cmd.scopes) {
      for (const scope of cmd.scopes) {
        if (!scopeCommandMap[scope]) {
          scopeCommandMap[scope] = [];
        }
        const desc = ENV.I18N.command.help[cmd.command.substring(1)] || "";
        if (desc) {
          scopeCommandMap[scope].push({
            command: cmd.command,
            description: desc
          });
        }
      }
    }
  }
  for (const list of [ENV.CUSTOM_COMMAND, ENV.PLUGINS_COMMAND]) {
    for (const [cmd, config] of Object.entries(list)) {
      if (config.scope) {
        for (const scope of config.scope) {
          if (scope !== "all_private_chats") {
            continue;
          }
          if (!scopeCommandMap[scope]) {
            scopeCommandMap[scope] = [];
          }
          scopeCommandMap[scope].push({
            command: cmd,
            description: config.description || ""
          });
        }
      }
    }
  }
  const result = {};
  for (const scope in scopeCommandMap) {
    result[scope] = {
      commands: scopeCommandMap[scope],
      scope: {
        type: scope
      }
    };
  }
  return result;
}
function commandsForChatMember() {
  const list = [];
  for (const cmd of SYSTEM_COMMANDS) {
    if (ENV.HIDE_COMMAND_BUTTONS.includes(cmd.command)) {
      continue;
    }
    if (cmd.scopes && cmd.scopes.length === 0 && !cmd.adminOnly) {
      continue;
    }
    const desc = ENV.I18N.command.help[cmd.command.substring(1)] || "";
    if (desc) {
      list.push({
        command: cmd.command,
        description: desc
      });
    }
  }
  for (const list2 of [ENV.CUSTOM_COMMAND, ENV.PLUGINS_COMMAND]) {
    for (const [cmd, config] of Object.entries(list2)) {
      const scope = config.scope || [];
      if (scope.includes("all_private_chats")) {
        const desc = config.description || "";
        if (desc) {
          list.push({
            command: cmd,
            description: desc
          });
        }
      }
    }
  }
  return list;
}
function commandsDocument() {
  return SYSTEM_COMMANDS.map((command) => {
    return {
      command: command.command,
      description: ENV.I18N.command.help[command.command.substring(1)] || ""
    };
  }).filter((item) => item.description !== "");
}
class StopMessageHandling extends Error {
  constructor(message) {
    super(message);
    this.name = "StopMessageHandling";
  }
}
function checkMention(content, entities, botName, botId) {
  let isMention = false;
  for (const entity of entities) {
    const entityStr = content.slice(entity.offset, entity.offset + entity.length);
    switch (entity.type) {
      case "mention":
        if (entityStr === `@${botName}`) {
          isMention = true;
          content = content.slice(0, entity.offset) + content.slice(entity.offset + entity.length);
        }
        break;
      case "text_mention":
        if (`${entity.user?.id}` === `${botId}`) {
          isMention = true;
          content = content.slice(0, entity.offset) + content.slice(entity.offset + entity.length);
        }
        break;
      case "bot_command":
        if (content.slice(0, entity.offset).trim() !== "") {
          break;
        }
        if (entityStr.endsWith(`@${botName}`)) {
          isMention = true;
          const newEntityStr = entityStr.replace(`@${botName}`, "");
          content = content.slice(0, entity.offset) + newEntityStr + content.slice(entity.offset + entity.length);
        } else if (!entityStr.includes("@")) {
          isMention = true;
        }
        break;
    }
  }
  return {
    isMention,
    content
  };
}
function checkPrefix(content, prefix) {
  if (!prefix || !content.startsWith(prefix)) {
    return { isTrigger: false, content };
  }
  const rest = content.slice(prefix.length).trimStart();
  return { isTrigger: true, content: rest };
}
class GroupMention {
  handle = async (message, context) => {
    if (!isGroupChat(message.chat.type)) {
      return null;
    }
    debugLog("[diag] GroupMention 进入:", { chatId: message.chat.id, msgId: message.message_id, text: message.text?.slice(0, 50) });
    const replyMe = `${message.reply_to_message?.from?.id}` === `${context.SHARE_CONTEXT.botId}`;
    const input = (message.text || message.caption || "").trim();
    if (replyMe && !input.startsWith("/"))
      return null;
    let botName = context.SHARE_CONTEXT.botName;
    debugLog("[diag] GroupMention botName(初始):", botName);
    if (!botName) {
      debugLog("[diag] GroupMention botName 未初始化, 调 getMe 获取");
      const res = await createTelegramBotAPI(context.SHARE_CONTEXT.botToken).getMeWithReturns();
      botName = res.result.username || null;
      context.SHARE_CONTEXT.botName = botName;
      debugLog("[diag] GroupMention botName(getMe 后):", botName);
    }
    if (!botName) {
      throw new Error("Not set bot name");
    }
    const entities = message.text ? message.entities : message.caption ? message.caption_entities : null;
    const rawText = message.text || message.caption || "";
    const botCommandEntity = entities?.find((e) => e.type === "bot_command" && rawText.slice(0, e.offset).trim() === "");
    if (botCommandEntity) {
      const cmdStr = rawText.slice(botCommandEntity.offset, botCommandEntity.offset + botCommandEntity.length);
      const atIdx = cmdStr.lastIndexOf("@");
      const cmdName = atIdx === -1 ? cmdStr : cmdStr.slice(0, atIdx);
      const cmdSuffix = atIdx === -1 ? "" : cmdStr.slice(atIdx + 1);
      const known = knownCommands();
      if (known.has(cmdName)) {
        if (cmdSuffix === "" || cmdSuffix.toLowerCase() === botName.toLowerCase()) {
          debugLog("[diag] GroupMention 放行: 本 bot 命令", cmdStr);
          if (atIdx !== -1) {
            const prefix = rawText.slice(0, botCommandEntity.offset);
            const suffix = rawText.slice(botCommandEntity.offset + botCommandEntity.length);
            const cleanText = prefix + cmdName + suffix;
            if (message.text) {
              message.text = cleanText;
            } else if (message.caption) {
              message.caption = cleanText;
            }
            debugLog("[diag] GroupMention 剥离后缀:", cmdStr, "→", cmdName);
          }
          return null;
        }
        debugLog("[diag] GroupMention 拦截: 已知命令但 @ 了其他 bot", cmdStr);
        throw new StopMessageHandling("Ignore command for other bot");
      }
      debugLog("[diag] GroupMention 拦截: 未知命令", cmdStr);
      throw new StopMessageHandling("Ignore unknown command");
    }
    const dotText = (message.text || message.caption || "").trim();
    const parsed = parseCommand(dotText);
    if (dotText.startsWith("/") && parsed) {
      if (!knownCommands().has(parsed.command) || parsed.suffix && parsed.suffix.toLowerCase() !== botName.toLowerCase()) {
        throw new StopMessageHandling("Ignore command for other bot or unknown command");
      }
      const clean = parsed.command + (parsed.args ? ` ${parsed.args}` : "");
      if (message.text) {
        message.text = clean;
      } else {
        message.caption = clean;
      }
      return null;
    }
    const dotCommand = [...knownCommands()].find((cmd) => cmd.startsWith(".") && matchesCommand(dotText, cmd));
    if (dotCommand) {
      debugLog("[diag] GroupMention 放行: 点号命令", dotCommand);
      return null;
    }
    if (replyMe)
      return null;
    let isMention = false;
    if (message.text && message.entities) {
      const res = checkMention(message.text, message.entities, botName, context.SHARE_CONTEXT.botId);
      isMention = res.isMention;
      message.text = res.content.trim();
      debugLog("[diag] GroupMention text@检测:", { isMention, text: message.text?.slice(0, 50) });
    }
    if (message.caption && message.caption_entities) {
      const res = checkMention(message.caption, message.caption_entities, botName, context.SHARE_CONTEXT.botId);
      isMention = res.isMention || isMention;
      message.caption = res.content.trim();
      debugLog("[diag] GroupMention caption@检测:", { isMention, caption: message.caption?.slice(0, 50) });
    }
    if (!isMention && ENV.GROUP_TRIGGER_PREFIX) {
      const hasImage = !!extractImageFileID(message);
      if (message.text) {
        const res = checkPrefix(message.text, ENV.GROUP_TRIGGER_PREFIX);
        if (res.isTrigger) {
          if (res.content || message.reply_to_message || hasImage) {
            isMention = true;
            message.text = res.content;
          }
        }
      }
      if (!isMention && message.caption) {
        const res = checkPrefix(message.caption, ENV.GROUP_TRIGGER_PREFIX);
        if (res.isTrigger) {
          if (res.content || message.reply_to_message || hasImage) {
            isMention = true;
            message.caption = res.content;
          }
        }
      }
    }
    if (!isMention) {
      debugLog("[diag] GroupMention 未命中 @bot, 抛 Not mention");
      throw new StopMessageHandling("Not mention");
    }
    debugLog("[diag] GroupMention 命中触发, 放行 -> 下一个");
    return null;
  };
}
class AgentListCallbackQueryHandler {
  prefix;
  changeAgentPrefix;
  agentLoader;
  needAuth = TELEGRAM_AUTH_CHECKER.adminOnly;
  constructor(prefix, changeAgentPrefix, agentLoader) {
    this.prefix = prefix;
    this.changeAgentPrefix = changeAgentPrefix;
    this.agentLoader = agentLoader;
    this.createKeyboard = this.createKeyboard.bind(this);
  }
  static Chat() {
    return new AgentListCallbackQueryHandler("al:", "ca:", (context) => {
      return CHAT_AGENTS.filter((agent) => agent.enable(context.USER_CONFIG)).map((agent) => agent.name);
    });
  }
  static Image() {
    return new AgentListCallbackQueryHandler("ial:", "ica:", (context) => {
      return IMAGE_AGENTS.filter((agent) => agent.enable(context.USER_CONFIG)).map((agent) => agent.name);
    });
  }
  handle = async (query, data, context) => {
    const names = this.agentLoader(context);
    const sender = MessageSender.fromCallbackQuery(context.SHARE_CONTEXT.botToken, query);
    const params = {
      chat_id: query.message?.chat.id || 0,
      message_id: query.message?.message_id || 0,
      text: ENV.I18N.callback_query.select_provider,
      reply_markup: {
        inline_keyboard: this.createKeyboard(names)
      }
    };
    return sender.editRawMessage(params);
  };
  createKeyboard(names) {
    const keyboards = [];
    for (let i = 0; i < names.length; i += 2) {
      const row = [];
      for (let j = 0; j < 2; j++) {
        const index = i + j;
        if (index >= names.length) {
          break;
        }
        row.push({
          text: names[index],
          callback_data: `${this.changeAgentPrefix}${JSON.stringify([names[index], 0])}`
        });
      }
      keyboards.push(row);
    }
    return keyboards;
  }
}
function changeChatAgentType(conf, agent) {
  return {
    ...conf,
    AI_PROVIDER: agent
  };
}
function changeImageAgentType(conf, agent) {
  return {
    ...conf,
    AI_IMAGE_PROVIDER: agent
  };
}
function loadAgentContext(query, data, context, prefix, agentLoader, changeAgentType) {
  if (!query.message) {
    throw new Error("no message");
  }
  const sender = MessageSender.fromCallbackQuery(context.SHARE_CONTEXT.botToken, query);
  const params = JSON.parse(data.substring(prefix.length));
  const agent = Array.isArray(params) ? params.at(0) : null;
  if (!agent) {
    throw new Error(`agent not found: ${agent}`);
  }
  const conf = changeAgentType(context.USER_CONFIG, agent);
  const theAgent = agentLoader(conf);
  if (!theAgent?.modelKey) {
    throw new Error(`modelKey not found: ${agent}`);
  }
  return { sender, params, agent: theAgent, conf };
}
class ModelListCallbackQueryHandler {
  prefix;
  agentListPrefix;
  changeModelPrefix;
  agentLoader;
  changeAgentType;
  needAuth = TELEGRAM_AUTH_CHECKER.adminOnly;
  constructor(prefix, agentListPrefix, changeModelPrefix, agentLoader, changeAgentType) {
    this.prefix = prefix;
    this.agentListPrefix = agentListPrefix;
    this.changeModelPrefix = changeModelPrefix;
    this.agentLoader = agentLoader;
    this.changeAgentType = changeAgentType;
    this.createKeyboard = this.createKeyboard.bind(this);
  }
  static Chat() {
    return new ModelListCallbackQueryHandler("ca:", "al:", "cm:", loadChatLLM, changeChatAgentType);
  }
  static Image() {
    return new ModelListCallbackQueryHandler("ica:", "ial:", "icm:", loadImageGen, changeImageAgentType);
  }
  async handle(query, data, context) {
    const { sender, params, agent: theAgent, conf } = loadAgentContext(query, data, context, this.prefix, this.agentLoader, this.changeAgentType);
    const [agent, page] = params;
    const models = await theAgent.modelList(conf);
    const message = {
      chat_id: query.message?.chat.id || 0,
      message_id: query.message?.message_id || 0,
      text: `${agent} | ${ENV.I18N.callback_query.select_model}`,
      reply_markup: {
        inline_keyboard: await this.createKeyboard(models, agent, page)
      }
    };
    return sender.editRawMessage(message);
  }
  async createKeyboard(models, agent, page) {
    const keyboard = [];
    const maxRow = 10;
    const maxCol = Math.max(1, Math.min(5, ENV.MODEL_LIST_COLUMNS));
    const maxPage = Math.ceil(models.length / maxRow / maxCol);
    let currentRow = [];
    for (let i = page * maxRow * maxCol; i < models.length; i++) {
      currentRow.push({
        text: models[i],
        callback_data: `${this.changeModelPrefix}${JSON.stringify([agent, models[i]])}`
      });
      if (i % maxCol === 0) {
        keyboard.push(currentRow);
        currentRow = [];
      }
      if (keyboard.length >= maxRow) {
        break;
      }
    }
    if (currentRow.length > 0) {
      keyboard.push(currentRow);
      currentRow = [];
    }
    keyboard.push([
      {
        text: "<",
        callback_data: `${this.prefix}${JSON.stringify([agent, Math.max(page - 1, 0)])}`
      },
      {
        text: `${page + 1}/${maxPage}`,
        callback_data: `${this.prefix}${JSON.stringify([agent, page])}`
      },
      {
        text: ">",
        callback_data: `${this.prefix}${JSON.stringify([agent, Math.min(page + 1, maxPage - 1)])}`
      },
      {
        text: "⇤",
        callback_data: this.agentListPrefix
      }
    ]);
    if (models.length > (page + 1) * maxRow * maxCol) {
      currentRow.push();
    }
    keyboard.push(currentRow);
    return keyboard;
  }
}
function changeChatAgentModel(agent, modelKey, model) {
  return {
    AI_PROVIDER: agent,
    [modelKey]: model
  };
}
function changeImageAgentModel(agent, modelKey, model) {
  return {
    AI_IMAGE_PROVIDER: agent,
    [modelKey]: model
  };
}
class ModelChangeCallbackQueryHandler {
  prefix;
  agentLoader;
  changeAgentType;
  createAgentChange;
  needAuth = TELEGRAM_AUTH_CHECKER.adminOnly;
  constructor(prefix, agentLoader, changeAgentType, createAgentChange) {
    this.prefix = prefix;
    this.agentLoader = agentLoader;
    this.changeAgentType = changeAgentType;
    this.createAgentChange = createAgentChange;
  }
  static Chat() {
    return new ModelChangeCallbackQueryHandler("cm:", loadChatLLM, changeChatAgentType, changeChatAgentModel);
  }
  static Image() {
    return new ModelChangeCallbackQueryHandler("icm:", loadImageGen, changeImageAgentType, changeImageAgentModel);
  }
  async handle(query, data, context) {
    const { sender, params, agent: theAgent } = loadAgentContext(query, data, context, this.prefix, this.agentLoader, this.changeAgentType);
    const [agent, model] = params;
    await context.execChangeAndSave(this.createAgentChange(agent, theAgent.modelKey, model));
    console.log("Change model:", agent, model);
    const message = {
      chat_id: query.message?.chat.id || 0,
      message_id: query.message?.message_id || 0,
      text: `${ENV.I18N.callback_query.change_model} ${agent} > ${model}`
    };
    return sender.editRawMessage(message);
  }
}
const QUERY_HANDLERS = [
  AgentListCallbackQueryHandler.Chat(),
  AgentListCallbackQueryHandler.Image(),
  ModelListCallbackQueryHandler.Chat(),
  ModelListCallbackQueryHandler.Image(),
  ModelChangeCallbackQueryHandler.Chat(),
  ModelChangeCallbackQueryHandler.Image()
];
async function handleCallbackQuery(callbackQuery, context) {
  const sender = MessageSender.fromCallbackQuery(context.SHARE_CONTEXT.botToken, callbackQuery);
  const answerCallbackQuery = (msg) => {
    return sender.api.answerCallbackQuery({
      callback_query_id: callbackQuery.id,
      text: msg
    });
  };
  try {
    if (!callbackQuery.message) {
      return null;
    }
    const chatId = callbackQuery.message.chat.id;
    const speakerId = callbackQuery.from?.id || chatId;
    const chatType = callbackQuery.message.chat.type;
    for (const handler of QUERY_HANDLERS) {
      if (handler.needAuth) {
        const roleList = handler.needAuth(chatType);
        if (roleList) {
          let allowed = false;
          if (roleList.includes(ADMIN_AUTH_MARK)) {
            const isAdmin = isAdminUserId(speakerId);
            if (isAdmin === true || isAnonymousAdminMessage(speakerId, chatType)) {
              allowed = true;
            } else if (isAdmin === false) {
              return answerCallbackQuery("ERROR: Permission denied, admin only");
            } else {
              if (!isGroupChat(chatType)) {
                return answerCallbackQuery("ERROR: Permission denied, admin only");
              }
              const chatRole = await loadChatRoleWithContext(chatId, speakerId, context);
              if (chatRole === null) {
                return answerCallbackQuery("ERROR: Get chat role failed");
              }
              if (chatRole !== "administrator" && chatRole !== "creator") {
                return answerCallbackQuery("ERROR: Permission denied, admin only");
              }
              allowed = true;
            }
          } else {
            const chatRole = await loadChatRoleWithContext(chatId, speakerId, context);
            if (chatRole === null) {
              return answerCallbackQuery("ERROR: Get chat role failed");
            }
            if (!roleList.includes(chatRole)) {
              return answerCallbackQuery(`ERROR: Permission denied, need ${roleList.join(" or ")}`);
            }
            allowed = true;
          }
          if (!allowed) {
            return answerCallbackQuery("ERROR: Permission denied");
          }
        }
      }
      if (callbackQuery.data) {
        if (callbackQuery.data.startsWith(handler.prefix)) {
          return handler.handle(callbackQuery, callbackQuery.data, context);
        }
      }
    }
  } catch (e) {
    console.error("handleCallbackQuery", e);
    return answerCallbackQuery(`ERROR: ${e.message}`);
  }
  return null;
}
const seenByStore =  new WeakMap();
const TTL_SECONDS = 48 * 3600;
const LOCAL_LIMIT = 1e4;
async function claimMessage(key, legacyKey, messageId, force = false) {
  if (!force && !ENV.SAFE_MODE)
    return true;
  const database = ENV.DATABASE;
  let seen = seenByStore.get(database);
  if (!seen) {
    seen =  new Map();
    seenByStore.set(database, seen);
  }
  const now = Date.now();
  if ((seen.get(key) ?? 0) > now)
    return false;
  seen.set(key, now + TTL_SECONDS * 1e3);
  while (seen.size > LOCAL_LIMIT) seen.delete(seen.keys().next().value);
  try {
    if (await database.get(key) != null)
      return false;
    if (legacyKey && messageId !== void 0) {
      const raw = await database.get(legacyKey);
      let ids;
      try {
        ids = typeof raw === "string" ? JSON.parse(raw) : raw;
      } catch {
        ids = [];
      }
      if (Array.isArray(ids) && ids.includes(messageId))
        return false;
    }
    await database.put(key, "1", { expirationTtl: TTL_SECONDS });
    return true;
  } catch (e) {
    seen.delete(key);
    throw e;
  }
}
const MENU_SYNC_KEY_PREFIX = "admin_menu_synced:";
const MENU_SYNC_TTL_SECONDS = 7 * 24 * 60 * 60;
class AdminMenuSync {
  handle = async (message, context) => {
    if (isGroupChat(message.chat.type)) {
      return null;
    }
    const speakerId = message.from?.id;
    if (speakerId == null) {
      return null;
    }
    const isAdmin = isAdminUserId(speakerId);
    if (isAdmin !== true) {
      return null;
    }
    const botToken = context.SHARE_CONTEXT.botToken;
    const botId = botToken.split(":")[0];
    void this.syncAdminMenu(botToken, speakerId, botId).catch((e) => console.error("AdminMenuSync error:", e));
    return null;
  };
  async syncAdminMenu(botToken, speakerId, botId) {
    try {
      const commands = commandsForChatMember();
      const fingerprint = JSON.stringify(commands);
      const syncKey = `${MENU_SYNC_KEY_PREFIX}${speakerId}:${botId}`;
      if (await ENV.DATABASE.get(syncKey) === fingerprint) {
        return;
      }
      const api = createTelegramBotAPI(botToken);
      const params = {
        commands,
        scope: {
          type: "chat",
          chat_id: speakerId
        }
      };
      await api.setMyCommands(params);
      await ENV.DATABASE.put(syncKey, fingerprint, { expirationTtl: MENU_SYNC_TTL_SECONDS });
    } catch (e) {
      console.error("AdminMenuSync error:", e);
    }
  }
}
class EnvChecker {
  handle = async (update, context) => {
    if (!ENV.DATABASE) {
      return MessageSender.fromUpdate(context.SHARE_CONTEXT.botToken, update).sendPlainText("DATABASE Not Set");
    }
    return null;
  };
}
class WhiteListFilter {
  handle = async (update, context) => {
    const chat = update.message?.chat ?? update.callback_query?.message?.chat;
    if (chat && isGroupChat(chat.type) && !ENV.GROUP_CHAT_BOT_ENABLE) {
      return new Response(null, { status: 200 });
    }
    if (ENV.I_AM_A_GENEROUS_PERSON) {
      return null;
    }
    const sender = MessageSender.fromUpdate(context.SHARE_CONTEXT.botToken, update);
    let chatType = "";
    let chatID = 0;
    if (update.message) {
      chatType = update.message.chat.type;
      chatID = update.message.chat.id;
    } else if (update.callback_query?.message) {
      chatType = update.callback_query.message.chat.type;
      chatID = update.callback_query.message.chat.id;
    }
    if (!chatType || !chatID) {
      return null;
    }
    const text = `You are not in the white list, please contact the administrator to add you to the white list. Your chat_id: ${chatID}`;
    if (chatType === "private") {
      if (!ENV.CHAT_WHITE_LIST.includes(`${chatID}`)) {
        return sender.sendPlainText(text);
      }
      return null;
    }
    if (isGroupChat(chatType)) {
      if (!ENV.CHAT_GROUP_WHITE_LIST.includes(`${chatID}`)) {
        return sender.sendPlainText(text);
      }
      return null;
    }
    return sender.sendPlainText(
      `Not support chat type: ${chatType}`
    );
  };
}
class Update2MessageHandler {
  messageHandlers;
  constructor(messageHandlers) {
    this.messageHandlers = messageHandlers;
  }
  loadMessage(body) {
    if (body.edited_message) {
      return null;
    }
    if (body.message) {
      return body?.message;
    } else {
      return null;
    }
  }
  handle = async (update, context) => {
    const message = this.loadMessage(update);
    if (!message) {
      return null;
    }
    for (const handler of this.messageHandlers) {
      const handlerName = handler.constructor.name;
      let result = null;
      try {
        result = await handler.handle(message, context);
      } catch (e) {
        if (!(e instanceof StopMessageHandling)) {
          throw e;
        }
        debugLog(`[diag] 中间件 ${handlerName} 终止处理: ${e.message}`);
        return null;
      }
      if (result) {
        debugLog(`[diag] 中间件 ${handlerName} 返回响应, 中断后续链`);
        return result;
      }
      debugLog(`[diag] 中间件 ${handlerName} 放行 -> 下一个`);
    }
    return null;
  };
}
class CallbackQueryHandler {
  handle = async (update, context) => {
    if (update.callback_query) {
      return handleCallbackQuery(update.callback_query, context);
    }
    return null;
  };
}
class SaveLastMessage {
  handle = async (message, context) => {
    if (!ENV.DEBUG_MODE) {
      return null;
    }
    const lastMessageKey = `last_message:${context.SHARE_CONTEXT.chatHistoryKey}`;
    await ENV.DATABASE.put(lastMessageKey, JSON.stringify(message), { expirationTtl: 3600 });
    return null;
  };
}
class OldMessageFilter {
  handle = async (message, context) => {
    if (context.albumMessages && message.media_group_id) {
      const key = `processed-album:${context.SHARE_CONTEXT.botId}:${message.chat.id}/${message.media_group_id}`;
      if (!await claimMessage(key, void 0, void 0, true)) {
        throw new StopMessageHandling("Ignore processed album");
      }
      return null;
    }
    if (!ENV.SAFE_MODE) {
      return null;
    }
    const { lastMessageKey } = context.SHARE_CONTEXT;
    if (!await claimMessage(`processed:${lastMessageKey}/${message.message_id}`, lastMessageKey, message.message_id)) {
      debugLog("[diag] OldMessageFilter: 重复消息(Telegram重试), 终止处理");
      throw new StopMessageHandling("Ignore old message");
    }
    return null;
  };
}
class BotSenderFilter {
  handle = async (message, _context) => {
    if (message.from?.is_bot && !isAnonymousAdminMessage(message.from.id, message.chat.type)) {
      throw new StopMessageHandling("Ignore bot sender");
    }
    return null;
  };
}
class MessageFilter {
  handle = async (message, context) => {
    if (message.text) {
      return null;
    }
    if (message.caption) {
      return null;
    }
    if (message.photo || message.document?.mime_type?.startsWith("image/")) {
      return null;
    }
    throw new StopMessageHandling("Not supported message type");
  };
}
class CommandHandler {
  handle = async (message, context) => {
    if (message.text || message.caption) {
      return await handleCommandMessage(message, context);
    }
    return null;
  };
}
function isCommandText(text) {
  const normalized = text.trim();
  if (!normalized) {
    return false;
  }
  for (const command of knownCommands()) {
    if (matchesCommand(normalized, command)) {
      return true;
    }
  }
  return false;
}
class ChatHandler {
  handle = async (message, context) => {
    let albumMessages = context.albumMessages ?? null;
    if (message.media_group_id && !albumMessages) {
      const group = await collectMediaGroup(message);
      const representativeId = Math.min(...group.map((item) => item.message_id));
      if (message.message_id !== representativeId) {
        return null;
      }
      albumMessages = group;
    }
    if (!context.albumMessages && albumMessages?.some((item) => isCommandText(item.text || item.caption || ""))) {
      debugLog("[diag] ChatHandler 跳过: 相册内含命令");
      return null;
    }
    const groupText = albumMessages?.map((item) => item.text || item.caption || "").find((text) => text.trim()) || "";
    const ownText = (message.text || message.caption || "").trim();
    const isImageMessage = !!(message.photo || message.animation || message.document && message.document.mime_type?.startsWith("image/"));
    const hasChatImage = !!extractImageFileID(message) || !!albumMessages?.some((item) => extractImageFileID(item));
    if (isImageMessage && !ownText && !groupText && !message.reply_to_message && !hasChatImage) {
      debugLog("[diag] ChatHandler 跳过: 图片消息没有可提取的图片内容");
      return null;
    }
    const { params, imageMode, imageExtractFailed } = await extractUserMessage(message, context, albumMessages);
    const content = params.content;
    debugLog("[diag] ChatHandler 消息提取完成:", {
      textLength: typeof content === "string" ? content.length : content.filter((item) => item.type === "text").reduce((sum, item) => sum + item.text.length, 0),
      imageCount: Array.isArray(content) ? content.filter((item) => item.type === "image").length : 0,
      imageMode,
      imageExtractFailed,
      hasReply: !!message.reply_to_message,
      albumSize: albumMessages?.length ?? 0
    });
    return chatWithMessage(message, params, context, null, imageMode, imageExtractFailed);
  };
}
class ImageEditHandler {
  handle = async (message, context) => {
    if (!ENV.IMAGE_EDIT_ON_REPLY) {
      return null;
    }
    const referenced = message.reply_to_message;
    if (!referenced) {
      return null;
    }
    if (`${referenced.from?.id}` !== `${context.SHARE_CONTEXT.botId}`) {
      return null;
    }
    const fileId = referenced.photo?.at(-1)?.file_id;
    if (!fileId || !await isGeneratedImage(referenced, context)) {
      return null;
    }
    const prompt = (message.text || message.caption || "").trim();
    if (!prompt) {
      return null;
    }
    if (!context.USER_CONFIG.IMAGE_API_BASE || !context.USER_CONFIG.IMAGE_API_KEY) {
      return null;
    }
    const sender = MessageSender.fromMessage(context.SHARE_CONTEXT.botToken, message);
    return withPending(sender, message, async () => {
      try {
        const ids = [... new Set([fileId, ...(context.albumMessages ?? [message]).map(extractImageFileID).filter((id) => !!id)])].slice(0, 16);
        const sources = await Promise.all(ids.map((id) => downloadImageBlob(id, context)));
        const source = sources.length === 1 ? sources[0] : sources;
        const imageAgent = loadImageGen(context.USER_CONFIG);
        if (!imageAgent) {
          throw new Error("No available image model");
        }
        debugLog("[diag] ImageEditHandler 二次编辑:", { prompt: prompt.slice(0, 50), count: sources.length, bytes: sources.reduce((sum, item) => sum + item.size, 0) });
        const result = await imageAgent.request(prompt, context.USER_CONFIG, source);
        const resp = await sender.sendPhoto(result);
        await recordGeneratedImage(resp, message, context);
        return resp;
      } catch (e) {
        return await sender.sendPlainText(`ERROR: ${e.message}`);
      } finally {
        await saveBotReplyGroup(context, sender.getSentMessageIds());
      }
    }, { action: "upload_photo" }, context);
  };
}
const SHARE_HANDLER = [
  new EnvChecker(),
  new WhiteListFilter(),
  new CallbackQueryHandler(),
  new Update2MessageHandler([
    new BotSenderFilter(),
    new MessageFilter(),
    new AdminMenuSync(),
    new GroupMention(),
    new OldMessageFilter(),
    new SaveLastMessage(),
    new CommandHandler(),
    new ImageEditHandler(),
    new ChatHandler()
  ])
];
async function handleUpdate(token, update, requestStartedAt = Date.now()) {
  let context;
  try {
    context = await WorkerContext.from(token, update, requestStartedAt);
  } catch (e) {
    console.error("[diag] WorkerContext.from 异常:", e.message, "\nstack:", e.stack);
    return new Response(JSON.stringify({
      message: e.message,
      stack: e.stack
    }), { status: 500 });
  }
  if (context === null) {
    return null;
  }
  const rawMessage = update.message ?? update.channel_post;
  if (rawMessage) {
    recordChatMessage(rawMessage);
    if (rawMessage.media_group_id) {
      const albumFileId = extractImageFileID(rawMessage);
      if (albumFileId) {
        recordMediaGroupImages(rawMessage.media_group_id, [albumFileId], rawMessage.chat.id, context.SHARE_CONTEXT.botId);
      }
    }
  }
  for (const handler of SHARE_HANDLER) {
    try {
      if (handler instanceof Update2MessageHandler && update.message?.media_group_id) {
        const original = update.message;
        const album = await collectMediaGroup(original, void 0, `${context.SHARE_CONTEXT.botId}`);
        if (!album.some((item) => item.message_id === original.message_id))
          return null;
        const commands = album.filter((item) => {
          const text = (item.text || item.caption || "").trim();
          const parsed = parseCommand(text);
          return knownCommands().has(text) || parsed && knownCommands().has(parsed.command);
        });
        const command = commands.find((item) => ["/img", ".生图"].includes(parseCommand(item.text || item.caption || "")?.command || "")) ?? commands[0];
        const selected = command ?? album.find((item) => item.text || item.caption) ?? album[0];
        update = { ...update, message: { ...selected, reply_to_message: selected.reply_to_message ?? album.find((item) => item.reply_to_message)?.reply_to_message } };
        context = await WorkerContext.from(token, update, requestStartedAt);
        if (!context)
          return null;
        context.albumMessages = album;
      }
      const result = await handler.handle(update, context);
      if (result) {
        return result;
      }
    } catch (e) {
      console.error("[diag] handleUpdate 异常:", e.message, "\nstack:", e.stack);
      return new Response(JSON.stringify({
        message: e.message,
        stack: e.stack
      }), { status: 500 });
    }
  }
  return null;
}
function renderHTML(body) {
  return `
<html lang="en">  
  <head>
    <title>ChatGPT-Telegram-Workers</title>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="description" content="ChatGPT-Telegram-Workers">
    <meta name="author" content="TBXark">
    <style>
      body {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol";
        font-size: 1rem;
        font-weight: 400;
        line-height: 1.5;
        color: #212529;
        text-align: left;
        background-color: #fff;
      }
      h1 {
        margin-top: 0;
        margin-bottom: 0.5rem;
      }
      p {
        margin-top: 0;
        margin-bottom: 1rem;
      }
      a {
        color: #007bff;
        text-decoration: none;
        background-color: transparent;
      }
      a:hover {
        color: #0056b3;
        text-decoration: underline;
      }
      strong {
        font-weight: bolder;
      }
    </style>
  </head>
  <body>
    ${body}
  </body>
</html>
  `;
}
function errorToString(e) {
  return JSON.stringify({
    message: e.message,
    stack: e.stack
  });
}
function makeResponse200(resp) {
  if (resp === null) {
    return new Response("NOT HANDLED", { status: 200 });
  }
  if (resp.status === 200) {
    return resp;
  } else {
    return new Response(resp.body, {
      status: 200,
      headers: {
        "Original-Status": `${resp.status}`,
        ...resp.headers
      }
    });
  }
}
class Router {
  routes;
  base;
  errorHandler = async (req, error) => new Response(errorToString(error), { status: 500 });
  constructor({ base = "", routes = [], ...other } = {}) {
    this.routes = routes;
    this.base = base;
    Object.assign(this, other);
    this.fetch = this.fetch.bind(this);
    this.route = this.route.bind(this);
    this.get = this.get.bind(this);
    this.post = this.post.bind(this);
    this.put = this.put.bind(this);
    this.delete = this.delete.bind(this);
    this.patch = this.patch.bind(this);
    this.head = this.head.bind(this);
    this.options = this.options.bind(this);
    this.all = this.all.bind(this);
  }
  parseQueryParams(searchParams) {
    const query = {};
    searchParams.forEach((v, k) => {
      query[k] = k in query ? [...Array.isArray(query[k]) ? query[k] : [query[k]], v] : v;
    });
    return query;
  }
  normalizePath(path) {
    return path.replace(/\/+(\/|$)/g, "$1");
  }
  createRouteRegex(path) {
    return new RegExp(`^${path.replace(/\\/g, "\\\\").replace(/(\/?\.?):(\w+)\+/g, "($1(?<$2>*))").replace(/(\/?\.?):(\w+)/g, "($1(?<$2>[^$1/]+?))").replace(/\./g, "\\.").replace(/(\/?)\*/g, "($1.*)?")}/*$`);
  }
  async fetch(request, ...args) {
    try {
      const url = new URL(request.url);
      const reqMethod = request.method.toUpperCase();
      request.query = this.parseQueryParams(url.searchParams);
      for (const [method, regex, handlers, path] of this.routes) {
        let match = null;
        if ((method === reqMethod || method === "ALL") && (match = url.pathname.match(regex))) {
          request.params = match?.groups || {};
          request.route = path;
          for (const handler of handlers) {
            const response = await handler(request, ...args);
            if (response != null) {
              return response;
            }
          }
        }
      }
      return new Response("Not Found", { status: 404 });
    } catch (e) {
      return this.errorHandler(request, e);
    }
  }
  route(method, path, ...handlers) {
    const route = this.normalizePath(this.base + path);
    const regex = this.createRouteRegex(route);
    this.routes.push([method.toUpperCase(), regex, handlers, route]);
    return this;
  }
  get(path, ...handlers) {
    return this.route("GET", path, ...handlers);
  }
  post(path, ...handlers) {
    return this.route("POST", path, ...handlers);
  }
  put(path, ...handlers) {
    return this.route("PUT", path, ...handlers);
  }
  delete(path, ...handlers) {
    return this.route("DELETE", path, ...handlers);
  }
  patch(path, ...handlers) {
    return this.route("PATCH", path, ...handlers);
  }
  head(path, ...handlers) {
    return this.route("HEAD", path, ...handlers);
  }
  options(path, ...handlers) {
    return this.route("OPTIONS", path, ...handlers);
  }
  all(path, ...handlers) {
    return this.route("ALL", path, ...handlers);
  }
}
const helpLink = "https://github.com/TBXark/ChatGPT-Telegram-Workers/blob/master/doc/en/DEPLOY.md";
const issueLink = "https://github.com/TBXark/ChatGPT-Telegram-Workers/issues";
const initLink = "./init";
const footer = `
<br/>
<p>For more information, please visit <a href="${helpLink}">${helpLink}</a></p>
<p>If you have any questions, please visit <a href="${issueLink}">${issueLink}</a></p>
`;
async function bindWebHookAction(request) {
  const result = {};
  const domain = new URL(request.url).host;
  const hookMode = ENV.API_GUARD ? "safehook" : "webhook";
  const scope = commandsBindScope();
  for (const token of ENV.TELEGRAM_AVAILABLE_TOKENS) {
    const api = createTelegramBotAPI(token);
    const url = `https://${domain}/telegram/${token.trim()}/${hookMode}`;
    const id = token.split(":")[0];
    result[id] = {};
    result[id].webhook = await api.setWebhook({ url }).then((res) => res.json()).catch((e) => errorToString(e));
    for (const [s, data] of Object.entries(scope)) {
      if (data.commands.length === 0) {
        result[id][s] = await api.deleteMyCommands({ scope: data.scope }).then((res) => res.json()).catch((e) => errorToString(e));
      } else {
        result[id][s] = await api.setMyCommands(data).then((res) => res.json()).catch((e) => errorToString(e));
      }
    }
  }
  let html = `<h1>ChatGPT-Telegram-Workers</h1>`;
  html += `<h2>${domain}</h2>`;
  if (ENV.TELEGRAM_AVAILABLE_TOKENS.length === 0) {
    html += `<p style="color: red">Please set the <strong> TELEGRAM_AVAILABLE_TOKENS </strong> environment variable in Cloudflare Workers.</p> `;
  } else {
    for (const [key, res] of Object.entries(result)) {
      html += `<h3>Bot: ${key}</h3>`;
      for (const [s, data] of Object.entries(res)) {
        html += `<p style="color: ${data.ok ? "green" : "red"}">${s}: ${JSON.stringify(data)}</p>`;
      }
    }
  }
  html += footer;
  const HTML = renderHTML(html);
  return new Response(HTML, { status: 200, headers: { "Content-Type": "text/html" } });
}
const INGRESS_TIMESTAMP_HEADER = "x-webhook-received-at";
function resolveRequestStartedAt(request) {
  const now = Date.now();
  const forwarded = Number.parseInt(request.headers.get(INGRESS_TIMESTAMP_HEADER) || "");
  if (Number.isFinite(forwarded) && forwarded > 0 && forwarded <= now && now - forwarded < 6e4) {
    return forwarded;
  }
  return now;
}
async function telegramWebhook(request) {
  const requestStartedAt = resolveRequestStartedAt(request);
  try {
    const { token } = request.params;
    const body = await request.json();
    return makeResponse200(await handleUpdate(token, body, requestStartedAt));
  } catch (e) {
    console.error(e);
    return new Response(errorToString(e), { status: 200 });
  }
}
async function telegramSafeHook(request) {
  const requestStartedAt = resolveRequestStartedAt(request);
  try {
    if (ENV.API_GUARD === void 0 || ENV.API_GUARD === null) {
      return telegramWebhook(request);
    }
    console.log("API_GUARD is enabled");
    const url = new URL(request.url);
    url.pathname = url.pathname.replace("/safehook", "/webhook");
    const newRequest = new Request(url, request);
    newRequest.headers.set(INGRESS_TIMESTAMP_HEADER, `${requestStartedAt}`);
    return makeResponse200(await ENV.API_GUARD.fetch(newRequest));
  } catch (e) {
    console.error(e);
    return new Response(errorToString(e), { status: 200 });
  }
}
async function defaultIndexAction() {
  const HTML = renderHTML(`
    <h1>ChatGPT-Telegram-Workers</h1>
    <br/>
    <p>Deployed Successfully!</p>
    <p> Version (ts:${ENV.BUILD_TIMESTAMP},sha:${ENV.BUILD_VERSION})</p>
    <br/>
    <p>You must <strong><a href="${initLink}"> >>>>> click here <<<<< </a></strong> to bind the webhook.</p>
    <br/>
    <p>After binding the webhook, you can use the following commands to control the bot:</p>
    ${commandsDocument().map((item) => `<p><strong>${item.command}</strong> - ${item.description}</p>`).join("")}
    <br/>
    <p>You can get bot information by visiting the following URL:</p>
    <p><strong>/telegram/:token/bot</strong> - Get bot information</p>
    ${footer}
  `);
  return new Response(HTML, { status: 200, headers: { "Content-Type": "text/html" } });
}
function createRouter() {
  const router = new Router();
  router.get("/", defaultIndexAction);
  router.get("/init", bindWebHookAction);
  router.post("/telegram/:token/webhook", telegramWebhook);
  router.post("/telegram/:token/safehook", telegramSafeHook);
  router.all("*", () => new Response("Not Found", { status: 404 }));
  return router;
}
const Workers = {
  async fetch(request, env) {
    try {
      ENV.merge(env);
      return createRouter().fetch(request);
    } catch (e) {
      console.error(e);
      return new Response(JSON.stringify({
        message: e.message,
        stack: e.stack
      }), { status: 500 });
    }
  }
};

export { Workers as default };
//# sourceMappingURL=index.js.map
