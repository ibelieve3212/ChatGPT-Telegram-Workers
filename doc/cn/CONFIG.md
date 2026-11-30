# 配置

推荐在Workers配置界面填写环境变量， 而不是直接修改js代码中的变量

## KV配置

| KEY      | 特殊说明                                 |
|:---------|--------------------------------------|
| DATABASE | 先新建KV，新建的时候名字随意，然后绑定的时候必须设定为DATABASE |

## 系统配置

为每个用户通用的配置，只能在Workers配置界面或者toml中配置填写，不支持通过Telegram发送消息来修改。

> `array string`: 数组为空字符串，表示没有设置值，如果需要设置值，设置为`'value1,value2'`，多个值用逗号分隔。

### 基础配置

| KEY                       | 名称        | 默认值      | 描述              |
|---------------------------|-----------|----------|-----------------|
| LANGUAGE                  | 语言        | `zh-cn`  | 设置语言            |
| UPDATE_BRANCH             | 更新分支      | `master` | 检查更新的分支         |
| CHAT_COMPLETE_API_TIMEOUT | 聊天完成API超时 | `60`      | 同步 webhook 的配置上限（秒）；实际 LLM 阶段最多使用 40 秒，为 Telegram 发送及返回响应预留时间 |
| CHAT_FIRST_TOKEN_TIMEOUT | 文字首内容超时 | `15`      | 纯文字请求等待首个有效内容的秒数；仅在流式模式下生效（见 STREAM_MODE） |
| OPTIONAL_IMAGE_FIRST_TOKEN_TIMEOUT | 可选图片首内容超时 | `10`      | 图片非必需时等待首个有效内容的秒数，超时后去图重试 |
| CHAT_STREAM_IDLE_TIMEOUT | 流式空闲超时 | `15`      | 开始输出后连续无有效活动的秒数；每次有效活动都会重置 |

### Telegram配置

> 消息渲染行为(整条折叠引用块、表格转列表、代码块单独成条、链接预览关闭、富文本关闭)已固定在代码里
> (`packages/lib/core/src/config/features.ts`), 不再作为配置项暴露。

| KEY                       | 名称             | 默认值                         | 描述                                      |
|---------------------------|----------------|-----------------------------|-----------------------------------------|
| TELEGRAM_API_DOMAIN       | Telegram API域名 | `https://api.telegram.org/` | Telegram API的域名                         |
| TELEGRAM_AVAILABLE_TOKENS | 可用的Telegram令牌  | `''`(array string)          | 允许访问的Telegram Token，设置时以逗号分隔            |
| DEFAULT_PARSE_MODE        | 默认解析模式         | `HTML`                      | 默认消息解析模式(LLM 返回的 markdown 转为 Telegram HTML 渲染) |
| DEBUG_MODE                | 调试模式           | `false`                     | 控制流程追踪日志(中间件链/群聊 @提及检测/请求重试等 `[diag]` 日志)。默认仅输出 error 级日志; 排查问题时置 `true` 打开全部追踪日志 |
| I_AM_A_GENEROUS_PERSON    | 允许所有人使用        | `false`                     | 是否允许所有人使用                               |
| CHAT_WHITE_LIST           | 聊天白名单          | `''`(array string)          | 允许使用的聊天ID白名单                            |
| ADMIN_USER_IDS            | 管理员用户ID          | `''`(array string)          | 管理员用户ID白名单(逗号分隔)。仅这些用户可在私聊/群聊中执行管理命令(切换模型、/system 等)。为空时回退到群管理器判断。 |
| LOCK_USER_CONFIG_KEYS     | 锁定的用户配置键       | 默认值为 `OPENAI_API_BASE`        | 防止被替换导致token泄露的配置键                      |
| TELEGRAM_BOT_NAME         | Telegram机器人名称  | `''`(array string)          | 允许访问的Telegram Token对应的Bot Name，设置时以逗号分隔 |
| CHAT_GROUP_WHITE_LIST     | 群组白名单          | `''`(array string)          | 允许使用的群组ID白名单                            |
| GROUP_CHAT_BOT_ENABLE     | 群组机器人开关        | `true`                      | 是否启用群组机器人                               |
| GROUP_CHAT_BOT_SHARE_MODE | 群组机器人共享模式      | `true`                      | 开启后同个群组的人使用同一个聊天上下文                     |
| GROUP_TRIGGER_PREFIX | 群聊触发前缀          | `.小助手`                     | 群聊中以该前缀开头的消息会触发 bot 回复, 无需 @bot。前缀后跟空格或直接接内容均可, 前缀本身不发给 LLM。设为空字符串关闭前缀触发 |
| TELEGRAM_IMAGE_TRANSFER_MODE | 图片传输模式          | `base64`                    | 向 LLM 传输图片的方式: `base64`(bot 下载图片转 base64 发送) 或 `url`(直接传图片 URL)。`base64` 模式下大图片会自动分块编码, 不受 Workers 调用栈限制 |
| TELEGRAM_PHOTO_SIZE_OFFSET | 图片尺寸偏移 | `-1` | Telegram 将照片切成多档尺寸(从小到大排序), 取哪一档发给 LLM。默认 `-1` 最大档(最长边≤1280px, 识图/OCR 最清晰); `0` 最小档(≈90px, 省 token 但无法识图); 也可用中间档位如 `-2`。以「文件」方式发送的图片不受此配置影响(直接取原件, ≤20MB 超出回退缩略图) |
| IMAGE_FIRST_TOKEN_TIMEOUT | 必需图片首内容超时    | `30`                        | 用户明确要求识图/OCR 或消息只有图片时，等待视觉模型首个有效内容的秒数；超时后直接报错，不进行纯文字降级 |
| HISTORY_IMAGE_PLACEHOLDER | 历史图片占位符 | `''`(不设置) | 开启后，**历史消息里的图片不再发送给 LLM**，只发送该占位符文本(用于节省 token)。默认留空 = 历史图片照常发送。开启后也会转换此前保存的历史，仅影响出站历史及新轮保存，不改写旧记录；本轮明确附带或引用的图片仍发送原图，纯图片历史同样转为占位 |

> IMPORTANT: 必须把群ID加到白名单`CHAT_GROUP_WHITE_LIST`才能使用, 否则任何人都可以把你的机器人加到群组中，然后消耗你的配额。

> IMPORTANT: 受限TG的隐私安全策略，如果你的群组是公开群组或超过2000人，请将机器人设置为`管理员`，否则机器人无法响应`@机器人`的聊天消息。

> IMPORTANT: 必须在botfather中设置`/setprivacy`为`Disable`，否则机器人无法响应`@机器人`的聊天消息。

#### 锁定配置 `LOCK_USER_CONFIG_KEYS`

> IMPORTANT: 如果你遇到`Key XXX is locked`的错误，说明你的配置被锁定了，需要解锁才能修改。

`LOCK_USER_CONFIG_KEYS`的默认值为 `OPENAI_API_BASE`。为了防止通过运行时配置修改 API BASE URL 导致 token 泄露，默认锁定 `OPENAI_API_BASE`。如果你想解锁，可以将其从`LOCK_USER_CONFIG_KEYS`中删除。

### 历史记录配置

| KEY                | 名称       | 默认值       | 描述                  |
|--------------------|----------|-----------|---------------------|
| AUTO_TRIM_HISTORY  | 自动裁剪历史记录 | `true`    | 为避免4096字符限制，自动裁剪消息  |
| MAX_HISTORY_LENGTH | 最大历史记录长度 | `20`      | 保留的最大历史记录条数；`AUTO_TRIM_HISTORY=true` 时设为 `0` 或负数，停止回放和保存历史，本轮明确引用仍可使用 |
| MAX_TOKEN_LENGTH   | 最大令牌长度   | `-1`（不裁剪） | 以现在模型的价格只需要裁剪消息条数即可 |
| SESSION_IDLE_TIMEOUT | 会话闲时自动重置（秒） | `1800` | **仅群聊生效**。距上次对话超过此秒数则自动开新会话，避免多人长时段后强行耦合旧上下文。`0` 禁用。私聊默认不受影响（隔段时间继续之前话题是自然诉求），需私聊重置见 `SESSION_IDLE_TIMEOUT_PRIVATE` |
| SESSION_IDLE_TIMEOUT_PRIVATE | 私聊会话闲时重置（秒） | `0`（关闭） | 私聊是否启用闲时自动重置。默认 `0` 不重置；设为正秒数则私聊闲置超时后同样自动开新会话（如 `86400` 表示隔天回来开新会话） |
| CLEAR_ALSO_RESETS_HISTORY | `/clear` 联动重置会话 | `true` | `/clear` 是否同时清空会话历史（等效 `/new`）。`false` 则只清屏幕不清记忆 |

普通聊天沿用会话历史。回复本 bot 的文字回答时，按被回复的消息 ID 定位问答，并沿明确的回复关系取上下文。查不到对应问答时，按下方开关使用 Telegram 提供的被回复内容。回复群友时，按下方开关取被回复消息和实际讨论链。用户选中的引用原文随本轮提问发送，完成的问答照常保存。

历史按完成的问答分轮保存，并以请求进入时间排序（同一毫秒按提问消息 ID 排序）；不同轮次不再覆盖同一个历史快照。兼容读取旧版历史，无需手工迁移或清空。`/new`、启用联动的 `/clear` 及闲时重置会建立持久边界，迟到的旧轮不会重新加入边界后的历史。`/clear all` 在没有屏幕回复索引时也能重置历史，成功仍保持静默。

只有 Telegram 确认完整正文及独立代码块全部送达后才保存问答；占位、流式预览、未送达的完整回答不会进入模型历史。清屏索引与模型历史分开：每组回复独立保存，删除只标记确认消失的消息 ID，避免并发回复或清屏互相覆盖；兼容旧索引，无需手工迁移。`/clear N` 按不同消息 ID 计数，成功静默。

Workers KV 仍是最终一致存储：跨地区请求可能短暂读不到刚完成的问答或重置标记。同进程同步认领、持久化消息去重记录可抑制重复投递，但不提供跨实例原子锁或 Telegram 更新的恰好一次处理。Docker 的 SQLite/Redis 使用同一套分轮语义。重置历史不等于取消在途模型请求，旧回复仍可能稍后显示。

### 特性开关

| KEY                   | 名称       | 默认值                | 描述              |
|-----------------------|----------|--------------------|-----------------|
| HIDE_COMMAND_BUTTONS  | 隐藏命令按钮   | `''`(array string) | 修改后需要重新init     |
| SHOW_REPLY_BUTTON     | 显示快捷回复按钮 | `false`            | 是否显示快捷回复按钮      |
| EXTRA_MESSAGE_CONTEXT | 额外消息上下文  | `true`             | 默认附带被回复消息的文字和图片；本 bot 的回答查不到对应历史时也用这些内容兜底。回复相册中的一张图时，可从相册缓存补齐同组图片。用户选中的引文不受此开关影响 |
| REPLY_THREAD_CONTEXT  | 群友讨论串上下文 | `true`     | 回复群友消息时，沿实际回复关系回溯，并按时间拼入链上的用户发言。群聊需在 BotFather `/setprivacy` 关闭隐私模式（或设 bot 为管理员）才能收到链上全部消息。讨论串缓存随进程重启清空。本 bot 的问答关联随会话历史保存 |
| IMAGE_EDIT_ON_REPLY   | 回复生成图直接改图 | `true`     | 回复 bot 自己发送的生成图(含 `.生图`/`/img` 结果及历史修改结果)并写上修改要求, 即可直接二次编辑(图生图), 无需再带命令; 编辑结果可继续被回复编辑, 支持链式。只对有持久生成来源记录的图片生效；普通插件照片、他人图片和无来源记录的旧图走普通聊天；旧图仍可显式回复 `.生图 修改要求` 编辑 |
| STREAM_MODE           | 流模式      | `true`             | 打字机模式。注意: 部分 API 中转渠道为伪流式(攒齐全部内容才一次性返回)，流式模式无逐字体验却会启用 CHAT_FIRST_TOKEN_TIMEOUT 首字超时检查，导致这类渠道频繁报"首内容超时"。对接此类渠道时建议设为 `false` |
| SAFE_MODE             | 消息去重     | `true`             | 每条消息独立记录 48 小时，同进程在去重检查的首次 `await` 前认领，兼容旧 ID 数组；跨实例首次同时到达仍受 KV 最终一致限制。关闭后，相册仍只选择一个路由 |
| DEBUG_MODE            | 调试模式     | `false`            | 开启后会保存最新一条消息    |
| DEV_MODE              | 开发模式     | `false`            | 开启后会展示更多调试信息    |

## 全局配置

管理员通过 Telegram 命令(`/models`、`/imgmodels`)修改的配置，存储在**全局 KV key**(`global_config:{bot_id}`)中，**所有私聊和群聊共享同一份配置**。普通用户无法查看或修改这些配置。

环境变量(Workers 配置界面)作为默认值，全局 KV 的配置优先级更高(覆盖默认值)。所有 `xxx_MODELS_LIST` 可以是一个 URL 或一个 JSON 数组字符串。

### 通用配置

| KEY                          | 名称              | 默认值      | 描述                                                                     |
|------------------------------|-----------------|----------|------------------------------------------------------------------------|
| AI_PROVIDER                  | AI提供商           | `auto`   | 可选值 `auto, openai`（本 fork 仅保留 OpenAI 兼容格式） |
| AI_IMAGE_PROVIDER            | AI图片提供商         | `auto`   | 可选值 `auto, openai` |
| AV_SYNOPSIS                  | 卡片显示剧情         | `true`   | 从 airav 现抓一句中文剧情（每张卡片一次，约一秒）。抓不到（404 / 撞 Cloudflare）就省略这一行，不影响卡片 |
| AV_MIN_SCORE                 | 战力分门槛          | `0`      | 只推战力分不低于该值的影片。调高只推神作（`300` 以上基本就是高分作） |
| AV_MAX_TAGS                  | 题材显示上限         | `6`      | 卡片里最多显示几个题材标签 |
| AV_MAX_ACTORS                | 演员显示上限         | `3`      | 卡片里最多显示几个演员（优先女演员，站点没标性别时取全部） |
| AV_USE_LUCKY_POOL            | 默认只从精选池挑      | `true`   | `true`：默认推荐只在站点「今天冲哪个」精选池（约 529 部）里挑；带任何筛选条件时自动改为全库（32,000+ 部）。池子拉不到、或池子里的 id 全对不上片库时退化为全库随机 |
| AV_TIMEOUT                   | 数据请求超时         | `20`     | 单次请求超时（秒） |
| AV_REQUEST_DELAY             | 请求最小间隔          | `300`    | 两次数据请求之间的最小间隔（毫秒）。一条命令五六个请求，300ms 足够客气 |
| AV_DELETE_COMMAND            | 发完删除命令         | `false`  | `false`（默认）：保留那条 `/av` 命令消息，卡片 reply 在它下面，和 `/img` 生图一致，也方便回看当时查了什么。`true`：卡片发出后删掉命令消息，群里不刷屏（代价是卡片的引用头会显示「原始消息已删除」） |
| AV_SPOILER                   | 封面剧透遮挡         | `true`   | 封面用 spoiler 遮挡，点一下才显示（`sendPhoto` 的 `has_spoiler`） |
| AV_LTX_FILE                  | ed2k 索引文件        | `''`     | 卡片末尾 ed2k 段的数据来源：一个本地 JSON 文件（`{归一化番号: [ed2k...]}`，与 `jr_av.py` 的 `jr_ltx.json` 同名同格式）。`/av` 只读不联网；留空或文件不存在时正常出卡，只是不带 ed2k 段。Workers 版没有文件系统，填了也不生效。更新步骤见 `LOCAL.md` 的「ed2k 索引」一节 |
| SYSTEM_INIT_MESSAGE          | 全局默认初始化消息       | `null`   | 根据 `LANGUAGE` 自动选择四语言默认值（源文件在 `packages/lib/core/src/i18n/`）；显式配置后以配置值为准。默认提示词要求：先给结论、按重要性递减展开、短标题或分点、开头两行能独立成立、出处写在句末用 `[1](网址)`、不要末尾列来源清单、不要重复贴裸网址、不提及规则本身。发送方式见 `SYSTEM_PROMPT_MODE` |
| SYSTEM_PROMPT_MODE           | 系统提示词发送方式       | `system` | `system`: 作为标准 system 角色消息发送（兼容性最好）；`prepend`: 并入最后一条用户消息开头（仅请求时拼接，不写入历史）。⚠️ 部分中转渠道（如 gpt-free）会丢弃 system 消息，这类渠道必须设 `prepend`，否则 `SYSTEM_INIT_MESSAGE` 不生效 |
| ~~SYSTEM_INIT_MESSAGE_ROLE~~ | ~~全局默认初始化消息角色~~ | `system` | 废弃                                                                     |

### OpenAI 兼容渠道(聊天)

| KEY                     | 名称                      | 默认值                         |
|-------------------------|-------------------------|-----------------------------|
| OPENAI_API_KEY          | OpenAI API Key          | `''`(array string)          |
| OPENAI_CHAT_MODEL       | OpenAI的模型名称             | `gpt-4o-mini`               |
| OPENAI_API_BASE         | OpenAI API BASE         | `https://api.openai.com/v1` |
| OPENAI_API_EXTRA_PARAMS | OpenAI API Extra Params | `{}`                        |
| OPENAI_CHAT_MODELS_LIST | OpenAI 模型列表             | `''`                        |

聊天上下文通过本轮请求的 `messages` 发送。

### 生图渠道(独立配置)

生图渠道与聊天渠道**独立配置**，可以指向不同的 API。仅配置了 `IMAGE_API_BASE` 和 `IMAGE_API_KEY` 后 `/img` 命令才会自动启用，否则提示未配置。

| KEY                | 名称           | 默认值         | 描述                                      |
|--------------------|--------------|-------------|-----------------------------------------|
| IMAGE_API_BASE     | 生图渠道 API Base | `''`        | 生图渠道的基础 URL（如 `https://apihub.agnes-ai.com/v1`） |
| IMAGE_API_KEY      | 生图渠道 API Key  | `null`      | 生图渠道的 API Key                           |
| IMAGE_MODEL        | 生图模型名称        | `''`        | 默认生图模型（如 `agnes-image-2.5-flash`）      |
| IMAGE_MODELS_LIST  | 生图模型列表        | `''`        | 管理员可通过 `/imgmodels` 切换的模型列表。留空时自动拼接 `${IMAGE_API_BASE}/models` 拉取上游全部模型（不过滤，需自行选择生图模型）；也可填 URL 或 JSON 数组 |
| IMAGE_SIZE         | 图片尺寸         | `1024x1024` | 生成图片的尺寸                                 |

> **回复改图**: 配置生图渠道后, 直接回复 bot 之前生成的图片(`.生图`/`/img` 的结果)并写上修改要求, 即可继续编辑这张图(走 `/images/edits` 图生图), 不需要再打 `.生图` 命令; 编辑结果同样是 bot 发送的图片, 可以一直“回复上一张 → 继续改”链式编辑。
> **约束**: 只自动编辑已持久登记来源的生成图，不把普通插件照片当生成图。升级前没有来源记录的旧图无法自动判定，仍可显式回复 `.生图 修改要求` 编辑。可用 `IMAGE_EDIT_ON_REPLY=false` 关闭自动编辑。
> **命令改图**: 也可以显式带命令——回复任意一张图片(包括自己上传的照片、**静态表情包 .webp**)发 `.生图 去掉汽车`, 即以该图为底图执行指令。命令是明确意图, 所以不限制图片来源; 不回复图片时 `.生图` 仍是纯文生图。⚠️ 动态表情包(`.tgs`)/视频表情包(`.webm`)/动图无法解码成静态图, 会明确提示改为截图后再试。

相册在群触发和命令分流之前收齐，整组只走命令、自动编辑或聊天中的一条路径；收集到的明确生图命令优先，`/chat` 和群前缀识图也携带整组图片。纯图片不再被当成生图素材：私聊纯图直接走识图回复，群聊在 @bot、回复 bot 或触发前缀之后也正常回答；只有普通无触发的群消息(单图或相册)仍静默。caption 里带 `.生图`/`/img` 时仍优先走生图，并把这张图当参考图。默认等待 1.5 秒静默窗；已经执行后才到达的成员只补缓存、不重跑，也不能补进已发出的模型请求。此前未触发的群相册，迟到的明确 caption 可以首次触发。相册及回复链内存缓存会随进程重启丢失，引用旧相册会退化为 Telegram 提供的单张图；直接引用目标优先于较远祖先。

慢命令和自动图片编辑使用统一占位；短时删除 429 有限重试，仍删不掉的占位保留在 `/clear` 索引中。长流式只编辑一条截断预览，最终全文完整拆分。命令参数可用空格、换行或制表符分隔，斜杠命令的 `@bot` 后缀在群聊和私聊统一核对。论坛话题的新发正文、图片、命令菜单消息及输入状态显式传递 `message_thread_id`。

## 支持命令

| 命令         | 说明                  | 示例                                              |
|:-----------|:--------------------|:------------------------------------------------|
| `/help`    | 获取命令帮助              | `/help`                                         |
| `/new`     | 发起新的对话              | `/new`                                          |
| `/start`   | 获取你的ID，并发起新的对话      | `/start`                                        |
| `/chat`    | 直接与bot对话(把命令后的内容当聊天内容) | `/chat 你好`                             |
| `/img`     | 生成一张图片(所有用户可用, 配置生图渠道后自动启用)。**回复图片时 = 以该图为底图的改图** | `/img 图片描述` / 回复图片发 `/img 去掉汽车` |
| `.生图`     | `/img` 的中文别名, 功能一致(不进菜单, 私聊手打触发)  | `.生图 图片描述` / 回复图片发 `.生图 去掉汽车` |
| `/clear`   | 清理 bot 回复(管理员/群管理员)   | 回复某条 bot 回复后发 `/clear` 删除整组拆分消息; 或 `/clear N` 清理最近 N 条; `/clear all` 全部清理 |
| `/version` | 获取当前版本号，判断是否需要更新(管理员菜单)    | `/version`                                      |
| `/system`  | 查看当前一些系统信息(管理员菜单)          | `/system`                                       |
| `/models`  | 查看/切换聊天模型(仅管理员)              | `/models` 后通过内置菜单选择模型                           |
| `/imgmodels`  | 查看/切换生图模型(仅管理员)              | `/imgmodels` 后通过内置菜单选择模型                           |
| `/echo`    | 回显消息 JSON(仅管理员, 调试用)        | `/echo`                                         |

> **权限说明**: 启用 `ADMIN_USER_IDS` 后, 管理命令 `/version` `/system` `/models` `/imgmodels` `/echo` 仅 `ADMIN_USER_IDS` 白名单内的用户可执行(私聊/群聊均生效, 手动输入仍受鉴权)。未配置 `ADMIN_USER_IDS` 时, 群聊回退到群管理员/群主判断, 私聊禁止。
>
> **命令菜单(方案B)**: 群聊中不显示任何斜杠命令菜单(所有斜杠命令均需手动输入或通过内联按钮使用)。私聊中普通用户可见普通命令菜单(`/help` `/new` `/start` `/clear` `/img` 等); 当白名单用户在私聊发送消息后, bot 会自动通过 `BotCommandScopeChat` 为该用户设置包含管理命令的完整菜单, 因此只有白名单用户能看到 `/system`、`/models`、`/imgmodels`、`/echo` 等管理命令。

## 自定义命令

除了上述系统定义的指令，你也可以自定义快捷指令， 可以将某些较长的指令简化为一个单词的指令。

自定义指令使用环境变量设置 `CUSTOM_COMMAND_XXX`，其中XXX为指令名（使用时完整输入 `/XXX`），值为一条固定的命令文本(可带固定参数)。当消息文本与指令名完全一致时，bot 会把整条消息替换为该值并按系统命令处理。

注意: 自定义命令是"整条消息 → 固定值"的替换，不支持在命令后追加动态参数（需要带参数时请直接使用原命令）。

下面是一些自定义指令例子

| 指令                     | 值                            | 效果               |
|------------------------|------------------------------|--------------------|
| CUSTOM_COMMAND_models  | `/models`                    | 打开模型切换菜单      |
| CUSTOM_COMMAND_new     | `/new`                       | 快速发起新对话        |
| CUSTOM_COMMAND_beach   | `/img 月光下的沙滩`            | 一键生成示例图片       |

如果你是用toml进行配置，可以使用下面的方式：

```toml
CUSTOM_COMMAND_models = '/models'
CUSTOM_COMMAND_new = '/new'
CUSTOM_COMMAND_beach = '/img 月光下的沙滩'
```

## 自定义指令帮助信息

如果你想为自定义指令添加帮助信息，可以使用环境变量设置 `COMMAND_DESCRIPTION_XXX`，其中`XXX`为指令名，比如`COMMAND_DESCRIPTION_beach`，值为指令描述，比如`一键生成示例图片`。 这样就可以使用`/help`查看到自定义指令的帮助信息。

下面是一些自定义指令帮助信息例子

| 指令描述                        | 描述                           |
|-----------------------------|------------------------------|
| COMMAND_DESCRIPTION_models   | 打开模型切换菜单        |
| COMMAND_DESCRIPTION_new      | 快速发起新对话          |
| COMMAND_DESCRIPTION_beach    | 一键生成示例图片         |

如果你是用toml进行配置，可以使用下面的方式：

```toml
COMMAND_DESCRIPTION_models = '打开模型切换菜单'
COMMAND_DESCRIPTION_new = '快速发起新对话'
COMMAND_DESCRIPTION_beach = '一键生成示例图片'
```

如果你想将自定义命令绑定到telegram的菜单中，你可以添加如下环境变量`COMMAND_SCOPE_beach = "all_private_chats,all_group_chats,all_chat_administrators"`，这样插件就会在所有的私聊，群聊和群组中生效。

## 模型列表

支持使用 `/models`（聊天模型）和 `/imgmodels`（生图模型）命令获取支持的模型列表，并通过菜单选择切换。
模型列表配置项可以是 URL 或 json 数组。 如果是 URL，会自动请求获取模型列表，如果是 json 数组，会直接使用该数组。
当配置项为空时，会自动根据其 base api 拼接获取模型列表的 URL。

| 类型   | 配置项                 | 自动拼接生成的值                      |
|------|---------------------|-------------------------------|
| 聊天模型 | OPENAI_CHAT_MODELS_LIST | `${OPENAI_API_BASE}/models`  |
| 生图模型 | IMAGE_MODELS_LIST   | `${IMAGE_API_BASE}/models`（留空时自动拼接，不过滤，需自行选择生图模型）   |
