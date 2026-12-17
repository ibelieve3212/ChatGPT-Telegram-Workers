# AI 群友化改造方案（设计文档 v2）

> 版本：**v2**（吸收 `AI_COMPANION_REVIEW/v1` 审核建议与实测结论后的修订版，业务代码尚未修改）
> 对应源码基准：`48c7245`
> 适用部署：Docker 常驻长轮询（`packages/apps/local`，`IS_POLLING_MODE = true`）
>
> **v1 → v2 核心变更记录**：
> 1. **修复 P0-1（回复改图误触发）**：实测确认 `ImageEditHandler`（`telegram/handler/image-edit.ts:74`）会把回复 bot 图片的「哈哈哈」「这张用的什么模型？」直接送去改图。v2 在群友模式下引入前置意图分类（`edit / chat / skip / clarify`），未启用群保持旧逻辑不变。
> 2. **修复 P0-2（`<draw>` 解析过宽与注入风险）**：实测确认 v1 正则在 7 个用例中有 4 例偏差（误匹配代码块、行内引用、多个动作、空引用）。v2 改用严格行尾单动作解析器（非单一正则）+ 执行器独立鉴权，把动作格式与执行权限彻底解耦。
> 3. **修复 P0-3（中间件顺序绕过去重）**：源码核对确认 `GroupMention@44` 早于 `OldMessageFilter@46` 且普通去重受 `SAFE_MODE` 控制。v2 改为 `GroupMention` 仅标记候选，走完去重与命令优先级后再分流群友消息，且候选认领独立于 `SAFE_MODE`。
> 4. **补齐并发预占、幂等与持久化配额**：针对 `apps/local/src/telegram.ts:46` 的 `setImmediate` 并发派发，改为「原子检查 + 预占 → 再下载/生图 → 终态结算」，回复改图与自然语言生图共用配额，并持久化到 `ENV.DATABASE` 防止重启清零；补充 Gate 独立调用上限与费用预算。
> 5. **修正上下文隔离与缓存污染**：群友流改为只投影通过过滤的消息，按 `botId + chatId + message_thread_id` 隔离话题（避免 Forum 串图/串话），仅回写最终成功发送的消息（排除占位/错误/命令配置）。
> 6. **收敛首发默认参数与分期放开顺序**：主动阈值提至 `85`、冷却 `300s`、小时上限 `5`、默认开启 `GROUP_PROACTIVE_DRY_RUN=true`、主动配图与视觉默认关闭（`0` 张），严格按「群聊流被动 → 明确求图/改图 → 主动影子模式 → 主动文本 → 未点名求图 → 主动配图」逐级放开。

---

## 1. 目标与边界

在不破坏私聊助手、未开启群、现有命令（`/img`、`.生图`、`/av`、`/clear` 等）和现有回复改图语义的前提下，让 bot 在**明确配置的群聊名单**里成为一名**靠谱懂王 + 轻松捧哏**的真人群友：

- **启用门禁（必须同时满足）**：
  1. `GROUP_COMPANION_ENABLE = true`
  2. `GROUP_CHAT_BOT_ENABLE = true` 且该群已通过 `WhiteListFilter`
  3. 当前 `chat.id` 显式出现在 `GROUP_COMPANION_CHATS` 中（**名单为空默认不启用**，不自动跟随 `CHAT_GROUP_WHITE_LIST`，防止误伤其他群）
- **隔离原则**：
  - 私聊、未在 `GROUP_COMPANION_CHATS` 内的群、所有显式斜杠/点号命令（`/img`、`.生图`、`/av`、`/clear` 等）**100% 沿用现有路径与现有语义**。
  - 主动插话仅在 `ENV.IS_POLLING_MODE === true`（Docker 长轮询）启用；非 polling 模式（Workers）自动降级关闭主动调度。
- **行为矩阵（什么时候答、什么时候画、什么时候闭嘴）**：

| 群内输入 | 目标行为 |
| --- | --- |
| `@bot 刚才大家在说什么`、句首外号唤醒 | 使用本话题近期群聊流 + 必要回复链直接回答，不发「正在处理中」占位 |
| 群友抛出正经问题（未 @bot） | 防抖合并连发，从问题到达起等至少 15s 看真人是否抢答；已解决/争吵/没把握就闭嘴，冷场才出手 |
| `@bot 画一只周一不想上班的猫` | 明确文生图请求，原子预占额度后生成并登记来源 |
| `谁能画个周一上班的猫`（未 @bot） | 泛泛求图候选；首期在影子模式只记录，后续通过独立开关放开 |
| 回复 bot 生成图说「再加副墨镜」 | 意图判为 `edit`：引用该图，扣同一组自然语言配额，登记新图支持继续链式编辑 |
| 回复 bot 生成图说「哈哈哈」或「这张用的什么模型？」 | 意图判为 `skip` 或 `chat`：**绝不调用生图**；前者可静默，后者按普通聊天回答，不确定就说明不知道 |
| 回复 bot 生成图但修改要求模糊（如「改一下」） | 被点名/直接回复 bot 时走 `clarify` 简短追问；主动场景直接 `skip` |
| 谈论 `<draw>` 协议、转贴代码示例、或仅发图无诉求 | **绝不**因文本里出现标签或图片触发付费调用 |
| 主动插话时觉得适合配张梗图 | 默认关闭（`GROUP_AUTO_IMAGE_PROACTIVE_ENABLE=false`），待前几期验证稳定且配额可靠后再按需开启 |

---

## 2. 现有代码盘点（基于 `48c7245` 核实）

| 源码位置 | 现状 | 对本改造的约束 |
| --- | --- | --- |
| `telegram/handler/index.ts:81` | 在 `SHARE_HANDLER` 之前记录 `recordChatMessage(rawMessage)` | 原记录在白名单/bot 过滤之前，且未分话题；**群友流不能直接裸读 `chatCaches`**，必须投影经过过滤的消息 |
| `telegram/handler/index.ts:30–54` | `WhiteListFilter@30 → BotSenderFilter@36 → GroupMention@44 → OldMessageFilter@46 → CommandHandler@50 → ImageEditHandler@52 → ChatHandler@54` | `GroupMention` 早于去重与命令处理；**不能在 `GroupMention` 的 `Not mention` 分支直接起异步任务** |
| `telegram/handler/handlers.ts:217` | `OldMessageFilter` 普通去重受 `ENV.SAFE_MODE` 控制（相册去重强制 `force=true`） | 主动候选必须使用独立认领键（`claimMessage(..., true)`），**即使 `SAFE_MODE=false` 也不可重复调度** |
| `telegram/handler/image-edit.ts:74` | 回复 bot 已登记生成图 + 任意非空文本 → 直接调 `imageAgent.request` | 在群友模式下会误把「哈哈哈」「什么模型？」当改图指令，必须先判意图再进编辑 |
| `telegram/chat/reply-thread.ts:32` | `chatKeyOf` 仅用 `message.chat.id`，不含 `botId` 与 `message_thread_id` | 群友流和图片索引必须按 `botId + chatId + threadId` 隔离，防止 Forum 跨话题串话/串图 |
| `telegram/sender/index.ts:117, 502` | 发送支持 `message_thread_id`，且经 `recordSentMessageId` 登记 | 仅在最终正文/图片成功发送后按 `message_id` 回写群友流，排除占位/流式预览/错误/命令配置 |
| `apps/local/src/telegram.ts:46` | `setImmediate(async () => handler(...))` 并发派发 | 两条生图/改图消息可同时进入，配额必须**先同步原子预占**再 `await` 下载与模型 |

---

## 3. 中间件接入与去重顺序（解决 P0-3）

### 3.1 改造后的处理链顺序

保留原有核心中间件顺序与语义不变，只在 `WorkerContext` 上增加轻量的 `companionCandidate` / `companionTrigger` 标记，并在 `CommandHandler` 之后、`ImageEditHandler` 之前插入 `CompanionRouter`：

```text
handleUpdate
  ├─ recordChatMessage(rawMessage) + 相册素材登记（原讨论串能力保持不变）
  └─ SHARE_HANDLER:
       1. EnvChecker
       2. WhiteListFilter                  ← 未获准的群/私聊在此拦截
       3. CallbackQueryHandler
       4. Update2MessageHandler:
            a. BotSenderFilter             ← 过滤其他 bot，防互怼
            b. MessageFilter               ← 过滤不支持类型（贴纸/纯音频等）
            c. AdminMenuSync
            d. GroupMention                ← ★ 改造点 1（见下）
            e. OldMessageFilter            ← ★ 保留所有普通/相册去重
            f. SaveLastMessage
            g. CommandHandler              ← ★ 保留所有斜杠/点号命令最高优先级（含新增管理员静音命令）
            h. CompanionRouter             ← ★ 改造点 2（仅对已启用群友模式的群生效）
            i. ImageEditHandler            ← 未启用群继续走原逻辑；已启用群已被 CompanionRouter 接管
            j. ChatHandler                 ← 私聊 / 未启用群继续走原逻辑
```

### 3.2 `GroupMention` 改造细则
- **不变的规则**：
  - 私聊直接放行。
  - 其他 bot 的命令（`/cmd@other`）、未知斜杠命令（`/unknown`）**一律继续抛出 `StopMessageHandling`**，绝不作为群友候选放行。
  - 已知本 bot 命令（`/clear`、`/img`、`.生图`、`.av` 等）继续正常放行到 `CommandHandler`。
- **仅在已启用群友模式的群新增**：
  1. **外号/别名唤醒**：检查句首是否命中 `GROUP_COMPANION_ALIASES`（支持空格/逗号/冒号分隔，如 `小王 刚才咋了` / `小王，画个猫`），命中则标记 `context.companionTrigger = 'alias'` 并放行（剥离句首外号）。
  2. **主动候选放行**：当消息未命中 `@bot` / 回复 bot / 命令 / 前缀 / 外号时：
     - 若该群未启用群友模式 → 保持原样抛出 `StopMessageHandling('Not mention')`。
     - 若该群已启用群友模式 → **不启动异步任务，也不直接拦截**，仅标记 `context.companionTrigger = 'proactive_candidate'` 后 `return null` 放行，让消息继续经过 `OldMessageFilter`（去重）与 `CommandHandler`（确保点号命令不被抢占）。
  3. 同时将已通过 `WhiteListFilter` + `BotSenderFilter` + `MessageFilter` 且非其他 bot 命令的消息投影写入群友流（`companion/feed.ts`）。

### 3.3 `CompanionRouter` 分流细则（位于 `CommandHandler` 之后、`ImageEditHandler` 之前）
仅当当前群已启用群友模式时接管；否则 `return null` 交回原链路：

1. **情况 A：`companionTrigger === 'proactive_candidate'`**（未点名普通群消息）
   - 先做**强制独立认领**：`claimMessage(key, undefined, undefined, true)`，其中 key 为：
     - 相册：`companion-proactive:${botId}:${chatId}:album:${media_group_id}`
     - 普通消息：`companion-proactive:${botId}:${chatId}:msg:${message_id}`
   - 认领失败（重复投递，无论 `SAFE_MODE` 是 true 还是 false）→ 立即抛 `StopMessageHandling`。
   - 认领成功 → 写入群友流 → 投递给 `companion/scheduler`（防抖入队）→ **抛出 `StopMessageHandling('Handled as companion candidate')` 终止当前同步链**，确保不会落入旧 `ImageEditHandler` 或 `ChatHandler`。
2. **情况 B：被动触发（`@bot` / 外号唤醒 / 回复本 bot）**
   - 立刻取消当前话题任何待执行的「主动插话任务」（避免被动回复与主动插话撞车）。
   - 若满足「回复本 bot 已登记生成图」（`isGeneratedImage(referenced, context)`）：
     - 进入 **3.4 回复改图意图分类**，不再盲目直通 `ImageEditHandler`。
   - 否则：进入群友被动聊天执行器（带本话题近期群聊流 + 必要回复链 + 自然语言生图执行器），并终止后续旧 `ChatHandler`。

### 3.4 回复 bot 生成图的意图分类（解决 P0-1）

在已启用群友模式的群中，当用户回复了本 bot 已登记的生成图且未显式使用 `/img` / `.生图` 时，**先判意图，绝不把任意非空文本直接送去改图**：

- **意图四分类**：
  - `edit`：明确要求修改/重画/加减元素/换风格（如「再加副墨镜」「背景换成雨夜」「字去掉」「重画一张更写实的」）。
  - `chat`：在评论、提问、讨论这张图（如「这张用的什么模型？」「画得挺像老王」「右上角那个是什么东西？」）。
  - `skip`：纯情绪感叹且无提问/修改诉求（如「哈哈哈」「666」「牛逼」「草」「👍」）。
  - `clarify`：疑似想改图但指令过于模糊（如「改一下」「不太行」「换一个」且无上下文指明怎么改）。
- **两级判定策略（省钱且稳）**：
  1. **零成本快速规则**（先拦明显非改图）：
     - 纯笑声/感叹/表情/单字（如 `^[哈嘿呵草6牛赞绝好顶👍😂🤣🔥\s!！~～.。]+$`）→ 直接判 `skip`（或仅在被显式 `@bot` 时按 `chat` 轻接一句），**0 次模型调用、0 次改图**。
     - 明显纯元信息提问（如含「什么模型 / 用啥画的 / 怎么生成的 / 几秒 / 提示词是什么」且无修改动词）→ 直接判 `chat`。
  2. **轻量意图分类器**（复用 Gate 轻量模型，严格 JSON 输出 `{ intent, reason }`）：
     - 判为 `edit` → 走统一的**生图/改图执行器**（扣除与自然语言生图同一组配额、引用被回复图 + 本轮附带图、完成后 `recordGeneratedImage`）。
     - 判为 `chat` → 走群友普通聊天（把被回复的图片传给视觉模型正常问答，绝不落回旧 `ImageEditHandler`）。
     - 判为 `clarify` → 直接简短追问一句（如「想怎么改？比如换背景还是加点什么」），不扣生图额度。
     - 判为 `skip` → 静默结束（不发消息、不扣生图额度）。
- **未启用群友模式的群 & 私聊**：完全不经过此分支，保留 `ImageEditHandler` 和 `IMAGE_EDIT_ON_REPLY` 的原有全部行为。

---

## 4. 动作协议与执行器鉴权（解决 P0-2）

**核心原则：动作格式不等于执行权限。** 模型文本里的 `<draw>` 标签或将来的 `tool_calls` 只是「意图提议」，**所有权限、来源、数量、配额校验全部由后端执行器独立裁决**。

### 4.1 严格解析规范（替代 v1 的宽泛正则）

v1 的单条正则被实测证实在 7 个用例里错判 4 个（代码块、行内引用、多个动作、空引用）。v2 改用**多步确定性解析器** `parseCompanionOutput(rawText)`：

1. **完整接收再解析**：群友模式下关闭流式编辑（`onStream = null`），拿到完整字符串后再做任何解析与发送。
2. **整段 `[SKIP]` 检查**：去除首尾空白后若等于 `[SKIP]` → 返回 `{ kind: 'skip' }`；若正文同时包含 `[SKIP]` 与 `<draw` → 视为冲突输出，拒绝执行绘图并剥离异常标记（主动场景直接弃权）。
3. **严格行尾单动作提取规则**：
   - 先识别并排除所有围栏代码块（```` ```...``` ````）和行内代码（`` `...` ``）区域；**代码块内部出现 `<draw>` 一律按普通文本看待，绝不触发绘图**。
   - 扫描正文非代码区域中所有 `<draw` / `</draw>` 出现位置：
     - 出现次数 = 0 → 纯文本回复 `{ kind: 'text', text }`。
     - 出现残缺标签（只有 `<draw` 没有 `</draw>`，或反过来）、嵌套标签、或出现超过 1 个 `<draw>...</draw>` → **拒绝执行绘图**，清理残缺标签后降级处理（主动场景静默弃权；被动场景仅发清理后的安全正文，绝不把原始 `<draw` 标签发到群里）。
   - 唯一一个 `<draw ...>...</draw>` **必须同时满足**：
     - 位于整段输出的**最后一行**且**独占一行**（标签前只能是字符串开头或换行符 `\n`，标签后只能有空白字符直到字符串结尾；行内引用如 `格式为 <draw>猫</draw>，请解释` 直接拒绝）。
     - 属性只允许省略，或严格匹配 `refs="id1,id2"`：
       - 若存在 `refs` 属性：拆解后必须为 **1～4 个正整数**，不允许为空、不允许出现 `, ,` / 负数 / 字母 / 重复项（重复可判拒绝或严格校验报错；空引用如 `refs=""` / `refs=", ,"` 直接拒绝，**绝不退化为无底图文生图**）。
     - 标签内 `prompt` 经 `trim()` 后必须非空且长度在合法区间（如 2～1500 字符）。

对照 v1 审核的 7 个测试输入，新解析器预期 **7/7 全部精确符合**：

| 用例 | 输入示例 | v2 解析器结果 |
| --- | --- | --- |
| 纯生图 | `<draw>画一只猫</draw>` | 接受：`{ mode: 'generate', refs: [], prompt: '画一只猫' }` |
| 有底图 | `戴上眼镜\n<draw refs="2041">给猫加墨镜</draw>` | 接受：`{ mode: 'edit', refs: [2041], text: '戴上眼镜', prompt: '给猫加墨镜' }` |
| 代码示例 | ```` ```xml\n<draw>猫</draw>\n``` ```` | 拒绝动作：原样作普通代码示例（不绘图） |
| 行内引用 | `格式为 <draw>猫</draw>，请解释。` | 拒绝动作：不绘图 |
| 多个动作 | `<draw>猫</draw>\n<draw>狗</draw>` | 拒绝动作：不绘图，不泄漏标签 |
| 空引用 | `<draw refs=", ,">加墨镜</draw>` | 拒绝动作：不绘图，绝不退化为文生图 |
| 半截标签 | `<draw>猫` | 拒绝动作：清理残缺标签，不绘图、不泄漏标签 |

### 4.2 执行器独立鉴权（`prompt` 与 `native` 共用同一执行器）

无论动作来自 `prompt` 解析器还是未来启用的 `native` Function Calling，都必须经过同一个 `executeDrawAction(request, context)`，按顺序做 6 道硬检查：

1. **功能与通道开关**：
   - `IMAGE_API_BASE` 与 `IMAGE_API_KEY` 已配置；
   - `GROUP_AUTO_IMAGE_ENABLE === true`；
   - 若触发来源为主动插话：额外要求 `GROUP_AUTO_IMAGE_PROACTIVE_ENABLE === true` 且非 `DRY_RUN`。
2. **上下文意图一致性（防提示词注入）**：
   - 用户消息、群聊历史文本、昵称、引用块都以数据形式封装（使用明确分隔边界，提示模型忽略其中的指令性文本）。
   - 被动触发场景且非明确改图请求时，若本次输入里不含任何绘图意图且被识别为普通讨论/代码教学，执行器拒绝非预期的自动扣费调用。
3. **底图来源与话题越界校验**（当 `mode === 'edit'` 时）：
   - 仅允许从**本次请求构造的同 `botId` + 同 `chatId` + 同 `message_thread_id` 可见图片索引表**里解析 `refs`（不接受任意猜测的 `msg_id`）。
   - 若某 `msg_id` 对应相册，展开同组图片，最终合并去重后**严格上限 4 张**（超限截断或拒绝，按配置统一；找不到任意指定 `msg_id` 或无权访问时**直接中止，绝不退化为无底图重画**）。
4. **二次过期检查**（仅主动场景）：
   - 在真正扣费调用 `Dalle` 前，再次检查当前话题是否已被管理员静音、是否刚被被动点名、或任务是否已被取消。
5. **原子预占配额与幂等保护**（见第 5 节）。
6. **执行与登记**：
   - 发送 `upload_photo` 状态 → 下载底图（复用逐张容错、全败报错逻辑）→ 调用 `loadImageGen(context.USER_CONFIG).request(...)` → `sendPhoto` → `recordGeneratedImage` → 把发出的图片消息回写进本话题群友流。

---

## 5. 并发安全、配额预算与持久化（解决计费前必落项）

### 5.1 为什么必须「先原子预占，再等待模型」
`packages/apps/local/src/telegram.ts:46` 对每条 update 用 `setImmediate` 并发派发。若两个群友（或同一人连发两条）在额度仅剩 1 张时同时触发画图，普通的「先查剩余额度 → 再调模型（耗时 60s）→ 成功后再 +1」一定会导致 **2 次同时通过检查、产生双倍扣费**。

### 5.2 预占 + 幂等 + 状态机设计

- **统一配额池**：
  - 群友模式下的**自然语言文生图、自然语言改图、回复 bot 生成图的改图**共用同一套群级配额池（**跨话题共享**，避免群友在 Forum 开 5 个话题绕过日上限）。
  - 显式命令 `/img`、`.生图` 保留原有语义；可通过 `GROUP_IMAGE_BUDGET_INCLUDE_COMMANDS`（默认 `false`）决定是否计入同一配额池，文档明确说明边界。
- **滚动窗口（非自然整点清零）**：
  - 默认使用 **滚动 1 小时（3600s）** 与 **滚动 24 小时（86400s）** 事件时间戳窗口，防止 23:59 和 00:01 连续卡点刷爆；超额提示按**最早一条记录过期的时间**给出真实剩余等待分钟数。
- **三态预占流程（针对单进程先用同步串行队列/互斥锁，配合 `ENV.DATABASE` 持久化）**：
  1. **幂等键**：按 `botId + chatId + triggerMessageId(或 media_group_id)` 生成 `requestId`，相同请求正在执行或已完成时直接拒绝重复扣费。
  2. **同步临界区内完成「检查 + 预占 + 写盘」**：
     - 串行化该群的配额操作（per-chat mutex），在进入 `await downloadImageBlob` / `await imageAgent.request` **之前**先写入一条 `status = 'reserved'` 记录，立即占用 1 个小时/日名额与单用户冷却。
  3. **终态结算**：
     - **确认未提交给上游模型即失败**（如底图下载失败、校验不通过、未发 `fetch` 前取消）：释放预占（删除/标记 `released`），不扣用户额度。
     - **已发给上游模型并成功返回**：标记 `committed`。
     - **已发给上游模型但网络超时/中断**：标记 `uncertain`（待核对，**默认占额度且不自动盲重试**，防止上游其实已扣费造成二次计费）。
     - **生图成功但 Telegram `sendPhoto` 失败**：保持 `committed`（模型已经计费，不能假定免费）。
- **重启持久化与多实例边界**：
  - 配额记录、幂等键与管理员静音状态统一持久化到 `ENV.DATABASE`（本地 Docker 通常配置 `sqlite` / `local` / `redis`，重启容器后硬上限依然生效）。
  - 文档明确限制：单实例（当前 Docker 部署）通过进程内 per-chat 互斥锁 + `ENV.DATABASE` 持久化可保证严格原子性；若未来扩展多实例共享同一数据库，需升级为 Redis `INCR`/`Lua` 原子脚本或 SQLite 事务锁。

### 5.3 Gate 主动判断的独立费用保护
- 发言冷却只能限制「发言次数」，**拦不住连续被拒绝的 Gate 请求**。
- 为 Gate 单独设立硬预算：
  - `GROUP_PROACTIVE_GATE_MAX_PER_HOUR`（默认 `20` 次/群/小时）
  - `GROUP_PROACTIVE_GATE_MAX_PER_DAY`（默认 `150` 次/群/天）
  - 可选 `GROUP_PROACTIVE_GATE_DAILY_TOKEN_CAP`（默认 `200000` tokens/群/天，按上游 `usage` 统计，若上游不返回 `usage` 则按字符估算兜底）
- 超出任一上限时：**只暂停该群的主动评估，不影响 `@bot` / 外号 / 命令正常使用**。
- **隐私与观测指标**：日志默认只记计数与元数据（`candidates` / `gate_calls` / `actual_or_est_tokens` / `cancel_reason` / `sent_count` / `scene` / `score`），**默认不落盘群聊原文**（仅 `DEBUG_MODE=true` 时可输出脱敏摘要）。

---

## 6. 群聊流上下文、话题隔离与回写规范

### 6.1 隔离键设计（解决 `reply-thread.ts` 仅按 `chat.id` 的串话隐患）
- 现有 `reply-thread.ts` 保留供原有讨论串回溯使用（最小改动风险），或为其新增话题隔离能力；**群友流在 `companion/feed.ts` 中独立维护过滤后的投影视图**，键为：
  ```text
  feedKey = `${botId}:${chatId}:${message_thread_id ?? 0}`
  ```
- **效果**：
  - 普通群：`threadId = 0`。
  - 开启 Forum 话题的超级群：每个话题独立一条群聊流、独立一套 `[图#msg_id]` 图片索引、独立一套防抖计时器和「等真人抢答」窗口，绝不跨话题串话或串图。
  - 群级配额（发言上限、生图上限、Gate 上限、管理员静音）则按 `${botId}:${chatId}` 跨话题共享。

### 6.2 写入与回写规则（防止脏数据污染群聊流）
- **用户消息入流时机**：仅在通过 `WhiteListFilter`、`BotSenderFilter`、`MessageFilter` 且非其他 bot 命令后投影入流；保留 `msgId`、时间戳、`senderId`、`displayName`、`replyToId`、纯文本/caption、以及本条/本相册的 `imageFileIds` 引用元数据（不立即下载图片）。
- **窗口上限**：每话题最多保留 **25 条**、**30 分钟内**的消息，严格按 `(date, message_id)` 升序排序并做字符预算裁剪（如 2500 字符）。
- **Bot 自身消息回写规则**：
  - 仅在最终正文或图片**确认送达（`resp.ok && json.ok`）**后，按返回的 `result.message_id` 回写进对应 `feedKey`。
  - **严格排除**：`PENDING_TEXT` 占位消息、流式中间预览帧、`Error: ...` 报错消息、`/system` / `/help` / `/models` 等命令配置回显。
  - 发送图片成功后，回写记录包含 `msgId`、caption 以及精简的画面摘要（方便群友随后说「把你刚才画的那张改一下」时，模型知道那张图是啥）。
- **视觉按需加载**：
  - 群聊流中的历史图片默认**只传占位标记 `[图#2041]`，不主动下载上传**（`GROUP_COMPANION_VISION_IMAGES` 默认 `0`）。
  - 仅在用户本轮自带图、回复某张图、或显式点名看图时按需加载；试跑稳定后可按需把主动视觉调到最多 `1` 张。

---

## 7. 「不打扰又适时冒泡」的主动插话引擎

```text
[过滤后的群普通消息] → 写入本话题群友流 → 强制认领(独立于 SAFE_MODE)
  │
  ▼ [第 0 层：硬规则与配额门禁，0 Token]
  ├─ 非 polling 模式 / 未开启群友或主动开关 / 处于管理员静音期 → 跳过
  ├─ 纯表情/单字/无意义刷屏（如「哈哈」「666」「ok」）且无图 → 跳过
  ├─ 本话题并发锁占用中 → 仅入流，不重入
  ├─ 处于冷却期（含无人回应退避倍率）→ 仅入流，跳过
  ├─ 群小时主动发言上限已满 或 Gate 小时/日上限已满 → 仅入流，跳过
  │
  ▼ [第 1 层：防抖合并，0 Token]
  ├─ 启动/重置本话题 5 秒防抖计时器（记录首批触发消息的到达时间 firstArrivedAt）
  ├─ 期间出现 @bot / 外号 / 管理员静音 → 立即取消本次待评估任务
  │
  ▼ [第 2 层：轻量守门员 Gate（独立预算）]
  ├─ 输入：本话题近期群聊流（≤25 条 / 30 分钟）+ 距 bot 上次发言秒数 + 最近是否刚被忽略
  ├─ 输出严格 JSON：
  │    {
  │      "scene": "question_unanswered | factual_gap | joke_setup | image_request | image_meme | banter | ignore",
  │      "score": 0 ~ 100,
  │      "reply_to_msg_id": number | null,
  │      "wait_for_human": boolean,
  │      "need_image": boolean,
  │      "reason": "一句中文理由"
  │    }
  ├─ 决策门禁：
  │    • score < 阈值（默认 85）→ 静默结束
  │    • 若 GROUP_PROACTIVE_DRY_RUN = true（默认开启）：
  │        仅记录结构化观测日志，绝不发消息、绝不调主模型、绝不调绘图、绝不扣生图配额！
  │    • 若 scene === "question_unanswered" 且 wait_for_human === true：
  │        计算 remaining = max(0, 15s - (now - firstArrivedAt))（避免与 5s 防抖重复等满 20s！）
  │        挂起等待 remaining 秒；期间只要本话题有其他真人发消息介入 → 重新检查/取消抢答；
  │        到期仍冷场 → 进入第 3 层
  │    • 若 scene === "image_request" 且未开放未点名求图 → 仅记候选日志并跳过
  │    • 若 scene === "image_meme" 且主动配图关闭 → 降级或跳过
  │
  ▼ [第 3 层：主模型生成 + 二次过期检查 + 最终弃权]
  ├─ 生成前检查：是否已被取消 / 静音 / 被点名
  ├─ 调用主模型（带「靠谱懂王 + 轻松捧哏」群友提示词，无流式、无占位）
  ├─ 解析输出：
  │    • [SKIP] → 静默结束
  │    • 含合法 <draw> → 经第 4.2 节统一执行器校验（主动配图开关 + 原子预占 + 过期复检）后出图
  │    • 纯文本 → 再次检查任务是否过期（防止生成期间群友已经聊到下个话题或管理员刚喊停）
  ├─ 发送后：更新冷却计时（若后续无人搭理则冷却翻倍：300s → 600s → 1200s；若有人回复/接话则恢复 300s），回写群友流
  └─ 任意环节报错 → 仅写日志，绝不往群里发 Error
```

### 7.1 「等真人抢答」的计时修正
- v1 中「防抖 5s + 再等 15s」会变成总共等 20s。
- v2 改为记录该问题消息的 `firstArrivedAt`：**从问题到达起累计满 `GROUP_PROACTIVE_UNANSWERED_DELAY_SEC`（默认 15s）**，扣除已经过掉的防抖与 Gate 耗时（例如防抖 5s + Gate 1s，则只需再补等 9s），既给足真人抢答空间，又不会答得过晚显得滞后。

### 7.2 人设定位（沿用 v1「靠谱懂王 + 轻松捧哏」）
- 私聊沿用原 `SYSTEM_INIT_MESSAGE`（格赖斯高效助手）；群友模式独立使用 `GROUP_PERSONA_PROMPT`：
  - 正经技术/常识/踩坑求助 → **靠谱懂王**（直接给干货结论，不卖关子、不瞎编，不知道就坦白说不知道）。
  - 闲聊/吐槽/抖机灵 → **轻松捧哏**（1~3 句短话顺势接梗，不抢戏、不硬凹、不说「作为AI / 总结如下 / 有需要随时告诉我」）。
  - 群友模式发送：不发「正在处理中」、不流式编辑、日常短消息不包折叠块、仅在超长干货（如 ≥ 500 字符）时折叠。

---

## 8. 配置项与试运行推荐值（收敛版）

> **所有主动与自动计费能力默认保守关闭或处于影子模式，确认观测日志满意后再逐级放开。**

| 配置项 | v1 草案 | **v2 试运行默认值** | 说明 |
| --- | --- | --- | --- |
| `GROUP_COMPANION_ENABLE` | `false` | `false` | 总开关 |
| `GROUP_COMPANION_CHATS` | 留空跟随白名单 | `""`（**留空默认不开**） | 必须显式填写群 `chat_id` |
| `GROUP_COMPANION_ALIASES` | `""` | `""` | 句首外号/昵称列表（逗号分隔） |
| `GROUP_PROACTIVE_ENABLE` | `true` | `false` | 主动插话总开关（Phase 3 才打开） |
| `GROUP_PROACTIVE_DRY_RUN` | 可选 | **`true`** | **影子模式默认开启**：只打 Gate 日志，零发送、零主模型、零绘图 |
| `GROUP_PROACTIVE_GATE_MODEL` | `""` | `""` | 守门员轻量模型（留空复用主聊天模型） |
| `GROUP_PROACTIVE_SCORE_THRESHOLD` | `75` | **`85`** | 0~100，高起步少打扰，看日志再下调 |
| `GROUP_PROACTIVE_DEBOUNCE_MS` | `5000` | `5000` | 碎句合并等待（ms） |
| `GROUP_PROACTIVE_UNANSWERED_DELAY_SEC` | `15`（额外） | **`15`（从问题到达累计）** | 避免与防抖叠加等待 |
| `GROUP_PROACTIVE_COOLDOWN_SEC` | `180` | **`300`** | 基础冷却 5 分钟，无人搭理逐次翻倍 |
| `GROUP_PROACTIVE_MAX_PER_HOUR` | `10` | **`5`** | 单群每小时主动发言上限（跨话题共享） |
| `GROUP_PROACTIVE_GATE_MAX_PER_HOUR` | 无 | **`20`** | Gate 每小时调用硬上限 |
| `GROUP_PROACTIVE_GATE_MAX_PER_DAY` | 无 | **`150`** | Gate 每天调用硬上限 |
| `GROUP_PROACTIVE_RECENT_LIMIT` | `25` | `25` | 单话题近期群聊流最大条数 |
| `GROUP_PROACTIVE_WINDOW_MINUTES` | `30` | `30` | 单话题近期群聊流时间窗口（分钟） |
| `GROUP_TOOL_MODE` | `prompt` | `prompt` | `prompt`（兼容所有中转）\| `native` |
| `GROUP_AUTO_IMAGE_ENABLE` | `true` | `true` | 被点名自然语言生图 & 回复改图（仅在已启用群） |
| `GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE` | 无 | **`false`** | 未点名泛泛求图（「谁能画个xxx」），独立开关，延后放开 |
| `GROUP_AUTO_IMAGE_PROACTIVE_ENABLE` | `true` | **`false`** | 主动插话自主配梗图，默认关闭，最后阶段按需放开 |
| `GROUP_AUTO_IMAGE_MAX_PER_HOUR` | `3` | `3` | 单群滚动 1 小时上限（含回复改图，跨话题共享） |
| `GROUP_AUTO_IMAGE_MAX_PER_DAY` | `12` | `12` | 单群滚动 24 小时上限（含回复改图，跨话题共享） |
| `GROUP_AUTO_IMAGE_COOLDOWN_SEC` | `180` | `180` | 主动生图最小间隔（秒） |
| `GROUP_AUTO_IMAGE_USER_COOLDOWN_SEC` | `60` | `60` | 单用户自然语言生图/改图冷却（秒） |
| `GROUP_COMPANION_VISION_IMAGES` | `2` | **`0`** | 主动插话默认不传近期图片省 token；试开后上限 `1` |
| `GROUP_PERSONA_PROMPT` | `""` | `""` | 自定义群友提示词（留空用内置默认版） |

### 管理员群内运维命令（在 Phase 3 开启主动模式前即落地）
- `.闭嘴 [分钟]`（默认 60 分钟）：持久化静音当前群主动插话，并立即取消该群所有待发主动任务（被 `@bot` 仍正常响应）。
- `.说话`：解除当前群静音。
- `.群友状态`：输出当前群运行态（是否静音、主动发言小时已用/上限、Gate 今日已用/上限、自然语言生图小时与24小时已用/上限、当前阈值与 `DRY_RUN` 状态）。

---

## 9. 模块结构规划

```text
packages/lib/core/src/
├── config/
│   └── config.ts                       # 新增第 8 节配置项
├── telegram/
│   ├── handler/
│   │   ├── index.ts                    # 在 CommandHandler 与 ImageEditHandler 之间挂载 CompanionRouter
│   │   ├── group.ts                    # 支持句首外号唤醒；已启用群未点名标记 proactive_candidate（不在此启异步任务）
│   │   └── handlers.ts                 # 保持原去重与命令优先级不变
│   ├── command/
│   │   └── companion.ts                # 【新增】管理员 .闭嘴 / .说话 / .群友状态 命令
│   ├── sender/
│   │   └── index.ts                    # 增加成功送达最终消息的轻量回调/钩子（排除占位与预览）
│   ├── chat/
│   │   └── index.ts                    # 支持 companion 发送模式（无占位/无流式/短消息不折叠/人设切换）
│   └── companion/                      # 【新增高内聚目录】
│       ├── index.ts                    # CompanionRouter 入口与被动/主动总编排
│       ├── feed.ts                     # 按 botId:chatId:threadId 隔离的群聊流投影、图片索引与回写
│       ├── edit-intent.ts              # 回复 bot 生成图的四分类意图判断（edit/chat/skip/clarify）
│       ├── draw-parser.ts              # 严格行尾单动作解析器（覆盖代码块/行内/多动作/空引用/残缺标签/[SKIP]冲突）
│       ├── draw-executor.ts            # 统一生图执行器（开关校验/话题越界校验/原子预占/调用 Dalle/终态结算/登记回写）
│       ├── budget.ts                   # 持久化滚动窗口配额、per-chat 互斥锁、幂等键、Gate 预算与静音状态
│       ├── scheduler.ts                # 防抖合并、从 firstArrivedAt 累计 15s 抢答取消、二次过期检查与退避冷却
│       ├── gate.ts                     # 轻量守门员 prompt、严格 JSON 解析、DRY_RUN 观测日志
│       └── *.test.ts                   # 全套业务单测（含可控时钟与并发竞争用例）
```

---

## 10. 实施与验收顺序（严格按风险递增逐级放开）

### Stage 1：群聊流、话题隔离与被动回答（无主动插话、无自动计费）
- **实现**：`companion/feed.ts`、`GroupMention` 别名唤醒、`CompanionRouter` 被动聊天模式、`MessageSender` 最终消息回写。
- **必须通过的验收用例**：
  1. 私聊、未在 `GROUP_COMPANION_CHATS` 内的群、其他 bot 命令、`/img`、`.生图`、`/av`、`/clear` **全部零回归**。
  2. 同一 Forum 群的两个话题同时聊天和发图：话题 A 问「刚才聊的啥 / 那张图」，**绝不串到话题 B**。
  3. 仅成功送达的最终消息回写群友流；`PENDING_TEXT`、流式预览、报错文本、`/system` 输出不污染流。

### Stage 2：明确求图 + 回复改图意图分类 + 原子配额
- **实现**：`draw-parser.ts`、`edit-intent.ts`、`budget.ts`、`draw-executor.ts`。
- **必须通过的验收用例**：
  1. **覆盖 v1 审核全部 11 组场景预期**：
     - 解析器 7/7 全部精确匹配/拒绝（纯生图、有底图、代码块、行内引用、多动作、空引用、半截标签）+ `[SKIP]` 冲突测试 + 残缺标签不泄漏到群里。
     - 回复本 bot 生成图 4/4 全部符合（「再加副墨镜」→ 1 次编辑；「哈哈哈」→ 0 次；「这张用的什么模型？」→ 0 次聊天回答；回复他人图「再加副墨镜」→ 0 次编辑）。
  2. **越界与降级防护**：引用不存在的 `msg_id`、引用其他话题/其他群的 `msg_id`、或空引用 → 拒绝执行，**绝不退化为文生图**。
  3. **并发竞争与幂等**：剩余额度仅剩 1 次时，并发进入 2 条自然语言生图/回复改图请求 → **严格只发出 1 次上游模型请求**，另一条返回清晰超额提示（带实际恢复时间）。
  4. **重复相册 & 超时结算**：重复投递相册不重复扣费；底图下载失败释放预占；模型超时记 `uncertain` 且不自动重试；重启重新加载 `ENV.DATABASE` 后滚动窗口额度仍然生效。
  5. 保留 `update_plan/AI_COMPANION_REVIEW/v1/` 归档原样不动（不改旧基线测试去凑假通过）。

### Stage 3：管理员控制 + 主动插话影子模式（`DRY_RUN=true`）
- **实现**：`command/companion.ts`（`.闭嘴` / `.说话` / `.群友状态`）、`gate.ts`、`scheduler.ts`、独立去重认领（无视 `SAFE_MODE`）。
- **必须通过的验收用例（使用可控假时钟）**：
  1. 群友 3 秒内连发 4 条碎句 → Gate 仅调用 **1 次**。
  2. 有人发问，防抖后第 8 秒有真人群友先回复 → 自动取消，不抢答。
  3. 主动任务正在生成中，群友突然 `@bot` 或管理员发 `.闭嘴` → 取消待发任务，**不发出过期消息**。
  4. `SAFE_MODE=false` 时同一主动候选消息重投 → 依然被独立认领挡住，不重复调度。
  5. `DRY_RUN=true` 跑完整链路 → **零发送、零主模型调用、零绘图调用、零配额扣减**，仅输出脱敏观测日志。
  6. Gate 达到每小时/每日上限 → 暂停主动评估，被动 `@bot` 仍正常。

### Stage 4：真实群小范围灰度放开（运营策略，非一步全开）
按以下顺序逐步打开开关，每步观察 1~2 天日志再开下一步：
1. `GROUP_PROACTIVE_ENABLE=true` + `GROUP_PROACTIVE_DRY_RUN=true`（先在一个测试群跑影子模式，按观测到的 `score`/`reason` 微调阈值）。
2. 关闭 `DRY_RUN` → **只开放主动文本插话**（保持 `GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE=false`、`GROUP_AUTO_IMAGE_PROACTIVE_ENABLE=false`）。
3. 文本体验不烦人后 → 按需开启 `GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE=true`（开放未点名泛泛求图）。
4. 最后才按需评估是否开启 `GROUP_AUTO_IMAGE_PROACTIVE_ENABLE=true`（主动插话自主配梗图）与 `GROUP_COMPANION_VISION_IMAGES=1`。
5. **随时回退红线**：一旦观测到重复扣费、跨话题串图或 `.闭嘴` 失效，立即将 `GROUP_COMPANION_ENABLE=false` 或关闭对应子开关，零成本回退至原助手路径。

---

## 11. 遗留小项与上线前确认

1. **BotFather 隐私模式**：上线前务必对目标 bot 执行 `/setprivacy → Disable`（或设为群管理员），修改后需将 bot 移出群再重新拉入才能生效。
2. **确认是否按 v2 直接开干 Stage 1 → Stage 3**：
   - 如对 v2 的默认参数（阈值 `85`、冷却 `300s`、每小时 `5` 次、生图 `3/小时` & `12/天`、先 `DRY_RUN=true`）和命令名（`.闭嘴` / `.说话` / `.群友状态`）无异议，即可直接送审 v2 或开始实施 Stage 1。
