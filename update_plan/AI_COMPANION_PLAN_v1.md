# AI 群友化改造方案（设计文档 v1）

> 版本：**v1**（初版草案，待审阅，未改动任何业务代码）
> 变更记录：
> - `v1`：初版设计方案（四层不打扰引擎、兼容中转的 `<draw>` / `native` 双模式生图协议、「靠谱懂王 + 轻松捧哏」人设与四阶段落地计划）
> 适用部署：Docker 本地长轮询部署（`packages/apps/local`，`IS_POLLING_MODE = true`）
> 目标：在不破坏私聊助手、现有命令（`/img`、`.生图`、`/av`、`/clear` 等）和回复改图能力的前提下，让 bot 在指定群聊里成为一名**靠谱懂王 + 轻松捧哏**的真人群友：看得懂群里刚聊了什么、知道什么时候该插嘴什么时候该闭嘴、并在合适时机自主调用生图/改图模型。

---

## 1. 目标与核心约束

已确认的需求边界：

| 维度 | 约定 |
|---|---|
| 部署方式 | Docker 常驻长轮询（无 Workers 60s 红线，可放心使用进程内防抖计时器、内存冷却器、近期消息窗口与群级并发锁） |
| API 兼容性 | 聊天 API 渠道不确定是否支持 OpenAI `tools`（Function Calling），且部分中转连 `system` 角色都会丢弃 → **默认采用「Prompt 动作协议」兼容一切 OpenAI 中转，同时保留 `native tools` 可选开关** |
| 人设定位 | **靠谱懂王 + 轻松捧哏**：有人问技术/常识/生活问题能一针见血答到点子上；群友抖机灵或吐槽能顺手接个梗；绝不说教、不写小作文、不装客服 |
| 活跃度原则 | **宁可少说一句，绝不乱插嘴打扰群友**；在真正需要它、没人接茬、或能接出好梗时才出手 |
| 生图触发边界 | 支持**全自然语言触发**：包括被 @/叫名字要图、群里泛泛说「谁能画个xxx / 来张xxx图」、以及主动插话时觉得极适合配一张梗图/改一张群友刚发的图；必须配严格的**单群每小时 / 每天生图配额** |
| 隔离原则 | 私聊仍保持原有高效助手行为与格赖斯提示词；群友模式按群白名单开启，未开启的群行为与现在完全一致 |

---

## 2. 现有代码盘点：复用与卡点

### 2.1 可以直接复用的底层能力
- **全量群消息采集**：`packages/lib/core/src/telegram/handler/index.ts` 已在所有中间件之前调用 `recordChatMessage(rawMessage)`；`packages/lib/core/src/telegram/chat/reply-thread.ts` 已按 `chat.id` 维护每群最多 300 条消息的内存缓存（含未 `@bot` 的群消息）与相册缓存（`media-group.ts`）。
- **独立生图 / 多图编辑管线**：`packages/lib/core/src/agent/openai.ts` 的 `Dalle` 已同时支持 `/images/generations` 和多图 `/images/edits`，且具备独立 180s 超时预算（`getImageGenerationTimeoutMs`）；`recordGeneratedImage` 会登记生图来源，后续群友回复该图可直接触发 `ImageEditHandler` 链式改图。
- **常驻长轮询运行环境**：`packages/apps/local/src/telegram.ts` 持续运行，天然支持延迟防抖与状态管理。

### 2.2 需要打通的 6 个卡点
1. **群聊硬拦截**（`telegram/handler/group.ts`）：未 `@bot` / 未回复 bot / 非命令 / 非触发前缀直接抛 `StopMessageHandling('Not mention')`，无法进入主动评估。
2. **有回复链、无群聊流**（`telegram/chat/reply-thread.ts`）：`chatCaches` 只按 `reply_to_message` 向上回溯；普通群聊大多不点「回复」直接连发，bot 看不到最近 20 条在聊什么。
3. **bot 自己的发言不在群聊时间线里**（`telegram/sender/index.ts`）：`recordChatMessage` 只记录收到的 update，bot 自己发出的文字和图片未回写到 `chatCaches`，会导致 bot 忘了自己刚才说过什么。
4. **对话模型与生图管线割裂**（`agent/openai.ts` + `telegram/chat/index.ts`）：聊天模型没有「我想画一张图」的输出通道，也无法引用群友刚发过的图片去走 `/images/edits`。
5. **交互体感太像客服**（`telegram/chat/index.ts` + `config/features.ts` + `i18n/zh-hans.ts`）：必发「正在处理中...」、流式反复编辑消息、长于 100 字就包 `<blockquote expandable>`、报错直接往群里发 `Error: ...`。
6. **缺少防刷屏护栏**：群友常把一句话拆成 3~5 条连发；没有防抖聚合、冷却计时和群级锁会导致连环抢话或同时触发多次生图。

---

## 3. 核心难题详拆：「不打扰，又在合适时机冒泡」怎么做

这是 AI 群友最难、也最决定体验的部分。**纯靠写一句「不要太活跃」的 prompt 是不管用的**，纯靠随机概率（比如 10% 概率回复）则会经常在尴尬的地方强行接话。

业界和实战中最稳的做法是 **「四层控制机制」：规则预筛 + 防抖聚合 + 双阶段判断 + 动态冷却（带话题衰减）**。

```
群内新消息 (非命令、非 @bot、非回复 bot)
  │
  ▼ [第 0 层：硬规则 & 配额门禁，0 Token，毫秒级]
  ├─ 该群未开启群友模式 / 当前处于管理员静音期 → 跳过
  ├─ 发送者是 bot / 频道自动转发 / 纯贴纸 / 纯表情 / 长度<2 且无图 → 跳过
  ├─ 群正在生成或评估中（并发锁） → 仅入群聊流缓存，不新开评估
  ├─ 处于主动发言冷却期，且非「热度例外」 → 仅入缓存，跳过
  └─ 本小时主动发言已达上限 → 仅入缓存，跳过
  │
  ▼ [第 1 层：防抖等待 + 无人搭理窗口，0 Token]
  ├─ 启动/重置 4~6 秒防抖计时器（群友一口气连发 4 条碎句，合并成一次评估）
  ├─ 期间如果有人直接 @bot 或回复 bot → 立即取消本次主动评估（让位于被动回复）
  └─ 计时结束，检查这批新消息是否有价值进入判断
  │
  ▼ [第 2 层：轻量守门员 Gate（打分制 + 场景分类）]
  ├─ 输入：最近 20 条群聊流（带消息号、时间差、人名、是否带图）+ 距 bot 上次发言秒数
  ├─ 输出严格 JSON：
  │    {
  │      "scene": "question_unanswered | factual_gap | joke_setup | image_request | image_meme | banter | ignore",
  │      "score": 0 ~ 100,
  │      "reply_to_msg_id": number | null,   // 明确该回哪条，或不引用直接发
  │      "wait_more_sec": 0 | 15,            // 刚发出的问题，要不要先等 15s 看有没有真人群友抢答
  │      "need_image": boolean,
  │      "reason": "一句中文理由(仅供日志)"
  │    }
  ├─ 决策逻辑：
  │    • score < 阈值（默认 75）→ 静默放弃
  │    • scene === "question_unanswered" 且 wait_more_sec > 0：
  │        先挂起 15 秒；15 秒内若已有真人回复该话题 → 自动取消（绝不和真人抢答！）；
  │        15 秒后依然冷场无人答 → 再出手帮答（这就是「靠谱懂王」最高光的时刻）
  │    • need_image === true 但生图配额已满 → 降级为纯文字接话或放弃
  │
  ▼ [第 3 层：主模型生成 + 最终弃权权]
  ├─ 主模型拿到群友完整人设 + 近期群聊流 + 可用图片清单
  ├─ 明确赋予主模型「临门一脚弃权权」：如果真想不到好接的，直接输出 [SKIP] → 什么也不发
  ├─ 成功生成后：按真人打字节奏轻微延迟（1~2.5s）后一次发出，不发「正在处理中」，不流式编辑
  └─ 任何超时/报错 → 只记日志，绝不往群里发 Error 提示
```

### 3.1 为什么「等 15 秒再答」和「动态冷却」极其关键？
- **不抢真人风头（Cold-shoulder Delay）**：群友问「Nginx 502 怎么排查」，如果 bot 2 秒秒回，懂行的真人群友就没机会说话了，大家会觉得「这群被机器人接管了」。先等 12~20 秒，真人答了它就闭嘴；没人理再出来给个干脆利落的答案，群友只会觉得「这 bot 真靠谱」。
- **退避式冷却（防连环刷屏）**：
  - 基础冷却：比如 **180 秒（3 分钟）** 内最多主动插话 1 次。
  - 连续主动发言未获回应惩罚：如果 bot 主动插了一句话，接下来没人回复它、也没人接它的茬，冷却自动翻倍（3 分钟 → 6 分钟 → 12 分钟），直到有真人主动回应或 @ 它才恢复正常冷却。
  - **相反地，连贯对话窗口**：如果 bot 刚主动插了一句，群友紧接着回它（点回复或顺着它的话聊），那就属于「正在和它聊」，不受 3 分钟冷却限制，可以自然接 1~2 轮再安静退场。
- **哪些场景直接拉高分，哪些场景直接 0 分？**
  - **高分（该出手）**：
    1. 有人抛出明确问题 / 求助 / 查事实，且十几秒没人答（靠谱懂王主场）。
    2. 群友明确提到 bot 的外号/名字（哪怕没打 `@`）。
    3. 有人泛泛喊「有没有人能画个xxx / 来张xxx梗图 / 谁把这图P一下」。
    4. 群友抛了一个极明显的段子铺垫或反问，顺嘴捧一句会很好笑（轻松捧哏主场）。
    5. 群里在争一个客观事实/冷知识且双方都猜偏了，一句短话能定音。
  - **低分 / 禁止插嘴（必须闭嘴）**：
    1. 两个群友正在高频你一句我一句私聊式对聊（30 秒内连续 4+ 条仅在 2 人间交互）。
    2. 负面情绪/吵架/敏感私人话题/单纯发泄牢骚。
    3. 流水账闲聊（「哈哈哈哈」「确实」「666」「吃了没」「晚安」）。
    4. 群里刚发了一个链接/截图，但大家还没表态，除非有人发问。
    5. 仅仅因为「好久没说话了」——**绝对不做定时暖场**，没话题就老实潜水。

### 3.2 成本估算（为什么不会贵）
- 第 0 层规则 + 4~6 秒防抖 + 3 分钟冷却会把群里 **85%~95% 的消息直接挡在 API 之外**。
- 一个 50 人的中等活跃群，一天 500 条消息，经过防抖和冷却真正走到第 2 层 Gate 的大约只有 **40~80 次/天**；如果 Gate 配一个便宜快模型（如 `gpt-4o-mini` / `gemini-2.5-flash` / 同渠道低价模型），输入约 800~1200 tokens、输出 ~60 tokens，成本几乎可忽略。
- 真正调主模型主动说话的，一天也就 **5~15 次**。

---

## 4. 自主生图 / 改图协议设计（兼容所有中转 API）

由于不确定聊天 API 渠道是否支持原生 OpenAI `tools` 参数，并且你当前环境可能走中转站，设计**双模式协议，默认使用兼容度 100% 的 `prompt` 动作块模式**。

### 4.1 群聊图片索引机制（让模型知道「哪张图能拿来改」）
在把近期群聊流喂给模型时，每条带图片的消息都标出它的消息 ID：

```text
[近期群聊记录]
(#2041 19:10) 老王: 我家猫今天坐姿像老板 [图#2041]
(#2042 19:10) 小李: 哈哈哈缺根雪茄和墨镜
(#2043 19:11) 老王: 谁帮我P个教父风格出来
```

- 模型不需要知道 Telegram 的 `file_id`，只需要引用 `refs="2041"`。
- 后端解析到 `refs="2041"` 后，直接从 `chatCaches`（含相册缓存 `media-group.ts`）取出 `#2041` 的 `file_id`，复用现有 `downloadImageBlob` + `Dalle.request(prompt, userConfig, blobs)`：
  - `refs` 为空 → 走 `/images/generations`（文生图，例如画梗图、画场景）
  - `refs` 非空 → 走 `/images/edits`（图生图 / P 图 / 改风格，支持引用最多 4 张底图，含相册）
- 生成后通过 `sender.sendPhoto(result, caption)` 发到群里，并调用 `recordGeneratedImage` 登记——这样群友后面直接回复这张图说「雪茄再大一点」，就能无缝走现有的 `ImageEditHandler`！

### 4.2 两种动作协议模式（配置项 `GROUP_TOOL_MODE`）

#### 模式 A：`prompt`（默认，兼容一切中转与 `SYSTEM_PROMPT_MODE=prepend`）
在群聊 system prompt 中约定轻量、严格、不易误触发的末尾动作块：

```text
如果你决定生成或修改一张图片（仅当群友明确想看图/P图，或配一张图确实极度出彩时使用，切勿滥用），
请在回复最后另起一行输出严格格式（不要包在代码块里）：
<draw refs="2041">把这只橘猫P成经典电影《教父》黑手党老大风格，戴复古墨镜、嘴里叼雪茄、身穿西装坐在昏暗办公室真皮椅上，电影胶片质感</draw>
- 如果是纯文生图（不需要底图），写 <draw>完整的画面描述</draw>
- 如果只想发图不说话，可以只输出这一行；也可以先写一句简短吐槽再换一行输出 <draw>...</draw>
- 如果不需要画图，绝不要输出 <draw> 标签
```

后端处理流程（**群友模式必须等完整回复再解析，绝不把 `<draw>` 标签流式露到群里**）：
1. 用严格正则提取 `<draw(?:\s+refs="([\d,\s]+)")?>([\s\S]+?)</draw>`，从正文里剥离该标签。
2. 剥离后若正文只剩 `[SKIP]` → 静默放弃。
3. 若提取到 `<draw>`：
   - 检查单群生图配额（每小时 / 每天上限）和 `IMAGE_API_BASE + IMAGE_API_KEY` 是否已配置：
     - **超配额**：若是主动插话想配梗图 → 放弃画图（保留正文或静默）；若是群友明确 `@bot` 要画图 → 回复一句自然的「今天画图额度用完啦，明天再画」或只发文字。
   - 合法且未超额：
     - 发送 `upload_photo` 状态（若有前置短句且不是特别短，可选择作为图片 `caption` 一起发，避免拆成两条刷屏；太长则先发文字再发图）。
     - 解析 `refs`，在 `chatCaches` 中校验所有被引用的 `msg_id` 必须属于**当前群**（防越群引用），最多取 4 张底图。
     - 调用 `loadImageGen(context.USER_CONFIG).request(prompt, context.USER_CONFIG, inputImages)`。
     - 发图并 `recordGeneratedImage`，同时把 bot 发出的这张图（含 caption 和生图 prompt 摘要）回写进 `chatCaches` 群聊流！
     - 生图失败处理：主动插话模式**静默吞错**（或仅发正文）；明确被 `@bot` 要求画图时，自然回复一句「刚刚画崩了/超时了，待会再试」。

#### 模式 B：`native`（可选，供确定支持 OpenAI Function Calling 的渠道开启）
- 在 `agent/openai.ts` 请求体中注入 `tools: [{ type: 'function', function: { name: 'generate_image', parameters: { prompt, reference_message_ids, caption } } }]`。
- 解析响应中的 `tool_calls`，进入与模式 A 完全相同的「配额检查 → 取底图 → 调 `Dalle` → 发图登记」执行器。
- **复用同一个执行器**，只在「怎么从 LLM 输出里解析生图意图」这一层有差异。

### 4.3 生图防刷与账单保护
| 护栏 | 建议默认值 | 说明 |
|---|---|---|
| `GROUP_AUTO_IMAGE_ENABLE` | `true`（仅在开启群友模式的群生效） | 总开关，关闭后群友仍可用 `/img` / `.生图` |
| `GROUP_AUTO_IMAGE_PROACTIVE_ENABLE` | `true` | 是否允许**主动插话**时自主出图（可单独关闭，只留被点名时自主出图） |
| `GROUP_AUTO_IMAGE_MAX_PER_HOUR` | `3` | 单群每小时自然语言生图上限（不含管理员 `/img` 或统一计入，可配置） |
| `GROUP_AUTO_IMAGE_MAX_PER_DAY` | `12` | 单群每天自然语言生图上限 |
| `GROUP_AUTO_IMAGE_COOLDOWN_SEC` | `180` | 主动出图最小间隔（避免连续斗图把钱烧光） |
| `GROUP_AUTO_IMAGE_USER_COOLDOWN_SEC` | `60` | 同一群友通过自然语言触发画图的冷却，防止单人连刷 |

---

## 5. 人设与说话风格设计（「靠谱懂王 + 轻松捧哏」）

### 5.1 默认群聊人设模板（`GROUP_PERSONA_PROMPT`，可配置覆盖）
私聊继续沿用现有的 `SYSTEM_INIT_MESSAGE`（格赖斯高效助手），**群聊（开启群友模式时）独立使用 `GROUP_PERSONA_PROMPT`**：

```text
你是这个 Telegram 群里的老群友，性格是「靠谱懂王 + 轻松捧哏」。

说话方式：
- 像真人用手机打字聊微信/TG：口语、自然、利落，平时 1~3 句话说完；除非别人明确在问复杂技术/方案，才稍微展开，但也别写成论文或客服文档。
- 禁止客服腔和 AI 味：不说「作为AI」「很高兴为你解答」「总结如下」「希望这能帮到你」「有需要随时告诉我」。
- 少用 Markdown 大标题、少用「1. 2. 3.」列清单，能一段大白话说清楚就别分点。
- 会看气氛：
  • 有人问正经问题/求证事实/踩坑排障 → 靠谱懂王模式，直给准确答案和关键点，不卖关子、不瞎编，不知道就坦白说「这个我也不确定」。
  • 大家在闲聊/吐槽/抖机灵 → 轻松捧哏模式，顺着梗轻抛一句，不强行抢戏，不硬凹烂梗。
- 记住群友名字，自然称呼，但别每句话都像点名一样把人名挂嘴边。
- 如果轮到你发言但你看完上下文觉得其实没什么好接的、或者插嘴会显得突兀，直接只输出 [SKIP]，不要硬聊。
```

### 5.2 群友模式发送体验调整（去「机器人感」）
在 `telegram/chat/index.ts` 中区分两种发送模式：`assistant`（私聊 & 显式命令） vs `companion`（群友聊天与主动插话）：

| 行为项 | `assistant`（现有） | `companion`（群友模式） |
|---|---|---|
| 「正在处理中...」占位消息 | 发送 | **不发送**（只发 `typing` / `upload_photo` 顶栏状态） |
| 流式反复编辑消息 | 开启（`STREAM_MODE`） | **关闭**（必须完整拿到回复才能剥离 `<draw>` / `[SKIP]`，且一次发出更像真人） |
| 长消息折叠 `<blockquote expandable>` | ≥ 100 字符折叠 | 仅在特别长（如 ≥ 500 字符的干货解答）时折叠；日常 1~4 句话直接普通消息 |
| 引用回复（`reply_to_message_id`） | 总是回复触发消息 | 被动 `@bot` 时回复触发消息；**主动插话时由 Gate/上下文决定**——针对某条具体消息就 reply 它，顺着大伙聊的接一句可直接发不强行引用 |
| 异常报错 | 往群里发 `Error: ...` | 主动插话**静默写日志**；被动 `@bot` 时给简短自然口语提示 |
| 真人节奏延迟 | 0ms | 主动插话若生成耗时 < 1.5s，补随机延迟至 1.5~2.5s 再发出 |
| 回写群聊流缓存 | 未回写 | **发送成功后立刻把 bot 的文字/图片回写进 `chatCaches`**，保证下次上下文连贯 |

---

## 6. 群聊上下文与记忆策略

群聊里**不能**沿用私聊那套「把全群消息全塞进 KV 历史」，否则 10 分钟就能把上下文和 KV 刷爆。建议**双轨分工**：

1. **近期群聊流（主上下文，进程内存）**：
   - 基于 `reply-thread.ts` 现有 `chatCaches`（每群 300 条容量）扩展：
     - 新增 `getRecentChatMessages(chatId, { maxCount: 25, maxAgeMs: 30 * 60 * 1000 })`。
     - 新增 `recordBotMessage(chatId, messageId, text, extra?)`，在 `MessageSender` 成功发文字/发图后调用。
     - 同步记录消息时间、发送者昵称、是否回复了某条 `reply_to_message_id`、是否带图（`hasImage` + 相册张数）。
   - 拼装成紧凑对话流注入给模型（控制在 ~2000~3000 字符内，超出裁剪最早的）。
   - **视觉附带策略**：
     - 如果本次触发消息自身带图、或回复了某张图 → 沿用现有逻辑，直接把图片传给多模态聊天模型看图。
     - 如果是主动插话且群聊流里最近 3 条有新发的图 → 可选附带最近 1~2 张图给主模型看图（由配置控制 `GROUP_COMPANION_VISION_IMAGES`，默认 2，控制 token 消耗）。
2. **明确回复链（已有能力保留）**：
   - 群友专门引用一条很早的旧消息 `@bot` 时，仍走现有的 `collectReplyThread` + `selectReplyHistory` 精准回溯。
3. **可选的轻量群聊「长期印象」**（放到后续 Phase 4+ 可选，不在 MVP 强加）：
   - 先把 30 分钟滑动群聊流做好，绝大多数群聊梗和讨论都在最近 20~30 条内；避免过早引入复杂摘要/向量库带来维护负担。

---

## 7. 配置项与管理员群内控制

### 7.1 建议新增的配置项（全量默认安全关闭）

```env
# === 总开关与范围 ===
GROUP_COMPANION_ENABLE=false                  # 总开关，默认关闭不影响现有部署
GROUP_COMPANION_CHATS=""                      # 生效群 chat_id 列表(逗号分隔)；留空且总开关开时可跟随 CHAT_GROUP_WHITE_LIST
GROUP_COMPANION_ALIASES=""                    # 群友叫它的外号/昵称(逗号分隔，如 "老王bot,小王,狗子")，命中即直接响应

# === 主动插话（不打扰核心参数） ===
GROUP_PROACTIVE_ENABLE=true                   # 是否允许主动插话(false 时仅增强被 @/别名 后的群聊流与人设)
GROUP_PROACTIVE_GATE_MODEL=""                 # 守门员轻量模型(留空则复用主聊天模型)
GROUP_PROACTIVE_SCORE_THRESHOLD=75            # 0~100，越高越安静，建议 75~80 起步
GROUP_PROACTIVE_DEBOUNCE_MS=5000              # 群友连发防抖等待(ms)
GROUP_PROACTIVE_UNANSWERED_DELAY_SEC=15       # 有人提问时先等真人抢答的秒数(0=不等)
GROUP_PROACTIVE_COOLDOWN_SEC=180              # 两次主动插话的最小冷却(秒)
GROUP_PROACTIVE_MAX_PER_HOUR=10               # 单群每小时主动插话硬上限
GROUP_PROACTIVE_RECENT_LIMIT=25               # 送给模型的近期群聊条数
GROUP_PROACTIVE_WINDOW_MINUTES=30             # 近期群聊时间窗口(分钟)

# === 自主生图 / 改图 ===
GROUP_TOOL_MODE="prompt"                      # "prompt"(默认，兼容所有中转) | "native"(OpenAI tools)
GROUP_AUTO_IMAGE_ENABLE=true                  # 自然语言触发画图/改图总开关
GROUP_AUTO_IMAGE_PROACTIVE_ENABLE=true        # 是否允许主动插话时自主配梗图/帮画图
GROUP_AUTO_IMAGE_MAX_PER_HOUR=3               # 单群每小时自然语言生图上限
GROUP_AUTO_IMAGE_MAX_PER_DAY=12               # 单群每天自然语言生图上限
GROUP_AUTO_IMAGE_COOLDOWN_SEC=180             # 主动生图冷却(秒)
GROUP_AUTO_IMAGE_USER_COOLDOWN_SEC=60         # 单个群友自然语言要图冷却(秒)

# === 人设与表现 ===
GROUP_PERSONA_PROMPT=""                       # 自定义群友提示词(留空用内置「靠谱懂王+轻松捧哏」默认版)
GROUP_COMPANION_VISION_IMAGES=2               # 主动插话时最多顺带看几张近期群图(0=不看图省钱)
```

### 7.2 群内运维快捷指令（仅管理员可用）
无需改环境变量重启容器，方便你直接在群里微调：
- `.闭嘴 [分钟]`（如 `.闭嘴 30` / `.闭嘴` 默认 60 分钟）：立刻静音当前群的主动插话（被 `@bot` 仍可响应），方便大家讨论正事时一键安静。
- `.说话`：解除当前群静音。
- `.群友状态`：查看当前群今日主动发言次数、剩余冷却、今日自然语言生图已用/上限、当前阈值（仅管理员）。

---

## 8. 目录结构与模块改动规划

原则：**核心逻辑集中在独立子目录 `telegram/companion/`，对现有中间件只做极薄的挂载**，确保开关关闭时零回归风险。

```text
packages/lib/core/src/
├── config/
│   └── config.ts                       # 新增 GROUP_COMPANION_* / GROUP_PROACTIVE_* / GROUP_AUTO_IMAGE_* 配置项
├── telegram/
│   ├── chat/
│   │   ├── reply-thread.ts             # 扩展: getRecentChatMessages() + recordBotMessage() + 图片/回复元数据
│   │   └── index.ts                    # 扩展: 支持 companion 发送模式、群聊流注入、调用生图动作执行器
│   ├── sender/
│   │   └── index.ts                    # 成功发送文字/图片后回写 recordBotMessage()
│   ├── handler/
│   │   ├── group.ts                    # 群友模式: 支持别名触发；未 @bot 时在开启主动插话的群转交 companion 旁路而非直接丢弃
│   │   ├── index.ts                    # 保持入口 recordChatMessage + 相册采集不变
│   │   └── handlers.ts                 # 接入 companion 旁路或静音命令
│   └── companion/                      # 【新增目录】全部群友逻辑高内聚于此
│       ├── index.ts                    # 总编排: 入口判定、并发锁、被动/主动分流
│       ├── state.ts                    # 群级运行态: 冷却、退避倍率、小时/日配额、用户冷却、静音期
│       ├── debounce.ts                 # 防抖定时器 + 「无人搭理等 15s」延迟队列(带真人抢答取消)
│       ├── feed.ts                     # 群聊流格式化([#msg_id 时间] 人名: 内容 [图#msg_id])与图片索引解析
│       ├── gate.ts                     # 第 2 层守门员: 组装评估 prompt、调用轻量模型、解析严格 JSON 与降级
│       ├── draw-action.ts              # 解析 <draw> 标签 / native tool_calls、越群校验、配额检查、调用 Dalle + 登记
│       └── *.test.ts                   # 全套纯单测(防抖合并、抢答取消、退避冷却、配额拦截、标签解析、越群防护)
```

---

## 9. 分阶段落地路线图

建议按 4 个独立可验收的阶段推进，每阶段都能单独上线观察体感，再决定下一阶段参数：

### Phase 1：看得懂群聊 + 说话像群友（先不做主动插话）
- **改动**：
  1. `reply-thread.ts` 扩展近期群聊流读取 + `MessageSender` 回写 bot 发言。
  2. `companion/feed.ts` 格式化近期 25 条群聊流。
  3. `group.ts` 支持外号/别名（`GROUP_COMPANION_ALIASES`）唤醒。
  4. `chat/index.ts` 新增 `companion` 发送模式（无人造「正在处理中」、无流式刷屏、不乱折叠、采用 `GROUP_PERSONA_PROMPT`）。
- **验收**：群里大家闲聊 10 句不 `@bot`，然后 `@bot` 或叫外号问「你怎么看刚才说的」——bot 准确接上话题、分得清谁说了啥、口吻像真人群友。

### Phase 2：自然语言自主生图 / 改图
- **改动**：
  1. 新增 `companion/draw-action.ts`（默认 `prompt` 模式的 `<draw refs="...">...</draw>` 解析与执行，同时预留 `native` 模式接口）。
  2. 新增 `companion/state.ts` 中的单群小时/日生图配额与单用户生图冷却。
  3. 接入 `chat/index.ts` 的 `companion` 响应收尾流程，复用现有 `downloadImageBlob` + `Dalle.request` + `recordGeneratedImage`。
- **验收**：
  - 群友说「@bot 帮我画张周一不想上班的打工猫」→ 直接出图，不需 `/img`。
  - 群友说「@bot 把刚才老王发的猫改成赛博朋克风格」→ 自动找到老王那张图走 `/images/edits` 出图。
  - 群友接着直接回复 bot 刚发出的图说「再加副墨镜」→ 无缝走现有 `ImageEditHandler` 二次编辑。
  - 超过小时/日上限后明确截断不烧账单。

### Phase 3：主动插话引擎（不打扰的核心）
- **改动**：
  1. 实现 `companion/debounce.ts`（4~6 秒碎句合并 + 15 秒等待真人抢答机制）。
  2. 实现 `companion/gate.ts`（场景分类 + 0~100 打分 + JSON 容错解析）。
  3. 完善 `companion/state.ts`（基础冷却 + 无人回应退避翻倍 + 连续对话豁免窗口 + 群并发锁）。
  4. 在 `group.ts` 放行未 `@bot` 消息进入旁路调度（不阻塞 webhook/polling 主循环），主模型支持 `[SKIP]` 临门弃权，支持主动触发 `<draw>` 配梗图。
- **验收**：
  - 群友连发 4 条碎句，Gate 只被调用 1 次。
  - 有人提问后真人 5 秒内抢答了，bot 自动取消不抢戏；没人理时 15 秒后出来靠谱解答。
  - 两人高频对聊 / 纯「哈哈哈」刷屏时完全安静。
  - 主动插话出错完全静默，群里看不到任何 `Error:`。

### Phase 4：运维控制与观测打磨
- **改动**：
  1. 管理员群内命令 `.闭嘴 [分钟]` / `.说话` / `.群友状态`。
  2. 完善 `DEBUG_MODE` 诊断日志：清晰打印每次 Gate 判定结果（`scene` / `score` / `threshold` / `reason` / `action`），方便根据真实群聊记录调阈值。
  3. 补齐文档（`doc/cn/CONFIG.md`）与完整单元测试，确认 `pnpm run test`、`eslint`、`pnpm run build:local`、`scripts/verify-fixes.mjs` 全绿。

---

## 10. 上线前置检查与避坑清单

1. **必须关闭 BotFather 隐私模式（否则 bot 根本收不到普通群消息）**：
   - 在 `@BotFather` 执行 `/setprivacy` → 选中你的 bot → 选 **Disable**（或者把 bot 设为群管理员）。
   - 注意：改完隐私模式后，**需要把 bot 移出群再重新拉进群**，Telegram 才会刷新该群的消息推送权限。
2. **建议开启 `DEBUG_MODE=true` 试跑前 2~3 天**：
   - 试跑初期可以把 `GROUP_PROACTIVE_SCORE_THRESHOLD` 设高一点（如 `80` 或 `85`），看日志里 Gate 对每批群聊的打分和理由，再决定调松还是收紧。
   - **甚至可以先跑「只记录不发言」的影子模式（Shadow Mode，可加开关 `GROUP_PROACTIVE_DRY_RUN=true`）**：在真实群里观察半天日志，确认它想插嘴的时机都靠谱，再打开真正发言！
3. **不要同时在同一个群里开多个 AI 群友 bot**：
   - 现有 `BotSenderFilter` 已忽略 `from.is_bot` 消息，避免无限互怼，但仍要确认不破坏这条规则。
4. **Workers 版兼容性说明**：
   - 本方案的防抖与内存冷却面向 Docker 常驻进程（`ENV.IS_POLLING_MODE === true`）；在非 polling 模式（Cloudflare Workers）下，主动插话默认自动降级关闭（只保留被动触发的群聊流与自然语言生图），避免无状态环境行为异常。
5. **模型输出 `<draw>` 泄漏防护**：
   - 群友模式下必须关闭流式编辑，等完整文本生成并完成 `<draw>` / `[SKIP]` 解析后再发送；即使模型输出了畸形半截 `<draw` 标签，解析器也应做兜底清理，避免把原始标签甩到群里出戏。

---

## 11. 待你审阅确认的细节

你看完后可以按需调整以下几点，定下来就按 Phase 1 → 4 开工：

1. **是否要加上面提到的 `GROUP_PROACTIVE_DRY_RUN=true`（影子模式）**？先在真实群里只打日志不说话观察半天，体感最稳。
2. **默认阈值与配额是否合适**？
   - 主动发言：冷却 `180s`、每小时上限 `10`、得分门槛 `75`（试跑期可设 `80`）、提问等真人抢答 `15s`。
   - 自然语言生图：每群每小时 `3` 张、每天 `12` 张、单人冷却 `60s`。
3. **群友外号/昵称**：你平时打算让群友怎么叫它（比如已有固定外号，可作为默认示例写进配置）？
4. **群内静音命令名**：`.闭嘴` / `.说话` / `.群友状态` 这套命名顺不顺手，还是想换别的词？
5. **Phase 推进节奏**：是一次性按 Phase 1 → 4 连贯做完再一起部署，还是先做完 **Phase 1 + Phase 2** 上线试试群聊流和自然语言画图，再上 **Phase 3 主动插话**？
