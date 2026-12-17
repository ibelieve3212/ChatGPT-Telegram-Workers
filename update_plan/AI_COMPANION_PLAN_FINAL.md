# AI 群友化改造方案（实施定稿）

> 状态：**定稿（设计已放行，可直接按 Stage 1 → Stage 4 实施）**
> 基准版本：基于 `AI_COMPANION_PLAN_v2.md`（经 `AI_COMPANION_REVIEW/v2` 审核放行）整合 5 项实施修正后收口
> 对应源码基准：`48c7245`
> 适用部署：Docker 常驻长轮询（`packages/apps/local`，`IS_POLLING_MODE = true`）
>
> **相对 v2 审核版整合的 5 项收口修正**：
> 1. **群聊流唯一写入点**（v2 审核项 1）：`GroupMention` 只负责打标记，不在其中写流；统一在 `CommandHandler` 之后由 `CompanionRouter` 按 `message_id` 幂等写入一次（排除命令正文；且 `GROUP_PROACTIVE_ENABLE=false` 时普通群消息仍正常入流供被点名时读取）。
> 2. **执行器按来源独立校验生图开关**（v2 审核项 2）：`executeDrawAction` 接收明确 `source`（`mentioned` / `edit_reply` / `unmentioned_request` / `proactive_meme`），其中 `unmentioned_request` 校验 `GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE`，`proactive_meme` 校验 `GROUP_AUTO_IMAGE_PROACTIVE_ENABLE`，彻底消除「开启未点名求图、关闭自主配图」时的两层开关冲突。
> 3. **影子模式费用口径明确**（v2 审核项 3）：`GROUP_PROACTIVE_DRY_RUN=true` 保证零群内发送、零主模型回答、零付费绘图、零发言与生图配额扣减；**但 Gate 本身产生的请求照常计入 Gate 小时/日调用与 token 上限**，触达上限即暂停主动评估。
> 4. **本地易失存储启动告警**（源码补充）：`packages/apps/local/src/index.ts` 启动时若 `GROUP_COMPANION_ENABLE=true` 且 `config.database.type === 'memory'`，输出明确告警提示重启后配额与静音状态会清零，建议改用 `sqlite` / `local` / `redis`。
> 5. **强制认领异常安全止损**（源码补充）：`CompanionRouter` 调用 `claimMessage(..., true)` 必须包 `try/catch`，KV 写入异常时记日志并立即抛 `StopMessageHandling` 停止调度，绝不继续执行或落入下游聊天。

---

## 1. 目标与边界

在不破坏私聊助手、未开启群、现有命令（`/img`、`.生图`、`/av`、`/clear` 等）和现有回复改图语义的前提下，让 bot 在**明确配置的群聊名单**里成为一名**靠谱懂王 + 轻松捧哏**的真人群友：

- **启用门禁（必须同时满足）**：
  1. `GROUP_COMPANION_ENABLE = true`
  2. `GROUP_CHAT_BOT_ENABLE = true` 且该群已通过 `WhiteListFilter`
  3. 当前 `chat.id` 显式出现在 `GROUP_COMPANION_CHATS` 中（**名单为空默认不启用**，不自动跟随 `CHAT_GROUP_WHITE_LIST`）
- **隔离原则**：
  - 私聊、未在 `GROUP_COMPANION_CHATS` 内的群、所有显式斜杠/点号命令（`/img`、`.生图`、`/av`、`/clear` 等）**100% 沿用现有路径与现有语义**。
  - 主动插话仅在 `ENV.IS_POLLING_MODE === true`（Docker 长轮询）启用；非 polling 模式（Workers）自动降级关闭主动调度。
- **行为矩阵**：

| 群内输入                          | 目标行为                                                                                      |
| ----------------------------- | ----------------------------------------------------------------------------------------- |
| `@bot 刚才大家在说什么`、句首外号唤醒        | 使用本话题近期群聊流 + 必要回复链直接回答，不发「正在处理中」占位                                                        |
| 群友抛出正经问题（未 @bot）              | 防抖合并连发，从问题到达起累计等至少 15s 看真人是否抢答；已解决/争吵/没把握就闭嘴，冷场才出手                                        |
| `@bot 画一只周一不想上班的猫`            | 明确文生图请求（`source = 'mentioned'`），原子预占额度后生成并登记来源                                            |
| `谁能画个周一上班的猫`（未 @bot）          | 未点名求图候选（`source = 'unmentioned_request'`）；受独立开关 `GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE` 控制  |
| 回复 bot 生成图说「再加副墨镜」            | 意图判为 `edit`（`source = 'edit_reply'`）：引用该图，扣同一组自然语言配额，登记新图支持继续链式编辑                         |
| 回复 bot 生成图说「哈哈哈」或「这张用的什么模型？」  | 意图判为 `skip` 或 `chat`：**绝不调用生图**；前者静默，后者按普通聊天回答，不确定就说明不知道                                  |
| 回复 bot 生成图但修改要求模糊（如「改一下」）     | 被点名/直接回复 bot 时走 `clarify` 简短追问；主动场景直接 `skip`                                              |
| 谈论 `<draw>` 协议、转贴代码示例、或仅发图无诉求 | **绝不**因文本里出现标签或图片触发付费调用                                                                   |
| 主动插话时觉得适合配张梗图                 | `source = 'proactive_meme'`，默认关闭（`GROUP_AUTO_IMAGE_PROACTIVE_ENABLE=false`），待前几期验证稳定后按需开启 |

---

## 2. 现有代码盘点（基于 `48c7245` 核实）

| 源码位置 | 现状 | 对本改造的约束 |
| --- | --- | --- |
| `telegram/handler/index.ts:81` | 在 `SHARE_HANDLER` 之前记录 `recordChatMessage(rawMessage)` | 原记录在白名单/bot 过滤之前且未分话题；**群友流不能直接裸读 `chatCaches`**，必须由 `CompanionRouter` 投影过滤后的非命令消息 |
| `telegram/handler/index.ts:30–54` | `WhiteListFilter@30 → BotSenderFilter@36 → GroupMention@44 → OldMessageFilter@46 → CommandHandler@50 → ImageEditHandler@52 → ChatHandler@54` | `GroupMention` 早于去重与命令处理；**不能在 `GroupMention` 启动异步任务，也不在其中写群友流** |
| `telegram/handler/handlers.ts:217` | `OldMessageFilter` 普通去重受 `ENV.SAFE_MODE` 控制（相册去重强制 `force=true`） | 主动候选必须使用 `claimMessage(..., true)` 独立认领，**无视 `SAFE_MODE`**，且写入异常时吞错停调度 |
| `telegram/handler/image-edit.ts:74` | 回复 bot 已登记生成图 + 任意非空文本 → 直接调 `imageAgent.request` | 群友模式下先判意图再决定是否编辑，未启用群保留原行为 |
| `telegram/chat/reply-thread.ts:32` | `chatKeyOf` 仅用 `message.chat.id` | 群友流和图片索引按 `botId:chatId:threadId` 严格隔离，群配额跨话题共享 |
| `telegram/sender/index.ts:117, 502` | 发送支持 `message_thread_id`，且经 `recordSentMessageId` 登记 | 仅在最终正文/图片确认送达后按 `message_id` 回写群友流 |
| `apps/local/src/telegram.ts:46` | `setImmediate(async () => handler(...))` 并发派发 | 配额必须在 `await` 下载/生图前先同步原子预占 |
| `apps/local/src/index.ts:28` | 支持 `memory / local / sqlite / redis` 存储 | 启用群友模式且配置为 `memory` 时必须打印持久化风险告警 |

---

## 3. 中间件接入、唯一入流点与去重顺序

### 3.1 处理链顺序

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
            d. GroupMention                ← ★ 仅打标记（alias / proactive_candidate），不写流、不起异步任务
            e. OldMessageFilter            ← ★ 保留原有去重
            f. SaveLastMessage
            g. CommandHandler              ← ★ 保留全部命令最高优先级（含管理员 .闭嘴 / .说话 / .群友状态）
            h. CompanionRouter             ← ★ 唯一群聊流写入点 + 候选强制认领 + 回复改图意图分流 + 被动群友聊天
            i. ImageEditHandler            ← 仅未启用群与私聊可达
            j. ChatHandler                 ← 仅未启用群与私聊可达
```

### 3.2 `GroupMention` 细则（只打标记，不写流）
- **不变规则**：私聊直接放行；其他 bot 命令（`/cmd@other`）与未知斜杠命令（`/unknown`）一律抛 `StopMessageHandling`；本 bot 已知命令正常放行至 `CommandHandler`。
- **已启用群友模式的群新增**：
  1. **句首外号/别名唤醒**：命中 `GROUP_COMPANION_ALIASES`（支持空格/逗号/冒号分隔）→ 剥离句首外号，标记 `context.companionTrigger = 'alias'` 并放行。
  2. **普通未点名群消息**：无论 `GROUP_PROACTIVE_ENABLE` 是 `true` 还是 `false`，只要该群已启用群友模式，均标记 `context.companionTrigger = 'proactive_candidate'` 并 `return null` 放行，交由 `OldMessageFilter` → `CommandHandler` → `CompanionRouter` 统一处理。
  - **原因**：即使关闭主动插话，普通群消息也必须经过去重与命令过滤后进入群聊流，这样群友随后 `@bot` 时 bot 才看得懂刚才在聊什么。

### 3.3 `CompanionRouter` 细则（位于 `CommandHandler` 之后、`ImageEditHandler` 之前）
仅当当前群已启用群友模式时接管；否则 `return null` 交回原链路：

1. **统一幂等写入群聊流（唯一写入点）**：
   - 走到这里说明消息已经通过白名单、非 bot、支持类型、去重，且**不是任何本 bot 命令**（命令已被 `CommandHandler` 截获返回）。
   - 按 `(feedKey, message_id)` 幂等投影写入本话题群聊流（相同 `message_id` 重复投递不会出现两份）。
2. **情况 A：`companionTrigger === 'proactive_candidate'`**（未点名普通群消息）
   - 若 `!ENV.IS_POLLING_MODE || !ENV.GROUP_PROACTIVE_ENABLE` → 仅完成上述入流，立即抛 `StopMessageHandling('Companion feed recorded only')` 结束。
   - 若允许主动评估 → 执行**强制独立认领**（包 `try/catch`）：
     ```ts
     const key = message.media_group_id
         ? `companion-proactive:${botId}:${chatId}:album:${message.media_group_id}`
         : `companion-proactive:${botId}:${chatId}:msg:${message.message_id}`;
     try {
         const claimed = await claimMessage(key, undefined, undefined, true);
         if (!claimed) {
             throw new StopMessageHandling('Duplicate companion candidate');
         }
     } catch (e) {
         if (e instanceof StopMessageHandling) {
             throw e;
         }
         console.error('[companion] claimMessage 写入异常, 停止本次主动调度:', e);
         throw new StopMessageHandling('Companion claim failed');
     }
     ```
   - 认领成功 → 投递给 `companion/scheduler` 防抖入队 → 立即抛 `StopMessageHandling('Handled as companion candidate')` 终止当前同步链。
3. **情况 B：被动触发（`@bot` / 外号唤醒 / 回复本 bot）**
   - 立刻取消当前话题任何待执行的「主动插话任务」。
   - 若回复本 bot 已登记生成图（`isGeneratedImage(referenced, context)`）→ 进入 **3.4 回复改图意图分类**。
   - 否则 → 进入群友被动聊天执行器（带本话题近期群聊流 + 必要回复链 + 统一生图执行器），返回 `Response` 终止后续旧 `ImageEditHandler` / `ChatHandler`。

### 3.4 回复 bot 生成图的意图分类
在已启用群友模式的群中，回复本 bot 已登记生成图且未显式用 `/img` / `.生图` 时，分四类：
- `edit`：明确修改/重画/加减元素/换风格 → 走统一生图执行器（`source = 'edit_reply'`），扣自然语言生图配额并登记新图。
- `chat`：评价/提问/查元信息 → 走群友普通聊天（传图给视觉模型回答，绝不落回旧 `ImageEditHandler`）。
- `skip`：纯笑声/感叹/表情（零成本正则直拦，如 `^[哈嘿呵草6牛赞绝好顶👍😂🤣🔥\s!！~～.。]+$`）→ 静默退出，0 模型调用、0 扣费。
- `clarify`：疑似改图但指令过于模糊 → 简短追问一句，不扣生图额度（主动场景直接 `skip`）。

未启用群友模式的群与私聊保持旧 `ImageEditHandler` 不变。

---

## 4. 动作协议与执行器鉴权

**核心原则：动作格式不等于执行权限。** `<draw>` 标签与未来的 `native tool_calls` 只是意图提议，全部校验由统一执行器 `executeDrawAction` 完成。

### 4.1 确定性输出解析器 `parseCompanionOutput(rawText)`

1. **完整接收再解析**：群友模式下关闭流式编辑（`onStream = null`）。
2. **`[SKIP]` 检查**：
   - `rawText.trim() === '[SKIP]'` → `{ kind: 'skip' }`。
   - 正文同时包含 `[SKIP]` 与 `<draw` / `</draw>` → 判定冲突，拒绝执行绘图并清理异常标签（主动场景直接弃权）。
3. **屏蔽代码区域**：
   - 扫描并记录所有围栏代码块（```` ```...``` ````）和行内代码（`` `...` ``）范围；**代码区域内的 `<draw>` 视为普通文本，不触发动作**。
4. **严格行尾单动作校验**：
   - 统计非代码区域中所有 `<draw` 开标签与 `</draw>` 闭标签：
     - 0 个开标签且 0 个闭标签 → 纯文本 `{ kind: 'text', text: rawText.trim() }`。
     - 开/闭数量不相等、嵌套、或完整标签数 > 1 → **拒绝动作**，清理非代码区的残缺/多余 `<draw...>` 与 `</draw>` 标签，绝不把原始标签发到群里（主动场景弃权，被动场景仅发清理后正文）。
   - 唯一一个完整 `<draw ...>...</draw>` **必须同时满足**：
     - 位于整段输出末尾且独占一行（前面只能是文首或 `\n`，后面仅允许空白字符直至文末；否则拒绝动作）。
     - 属性只允许省略，或严格为 `refs="..."`：
       - 若存在 `refs` 属性：按 `,` 拆分后必须为 **1～4 个严格正整数且不可重复**（不允许空串、`refs=", ,"`、非数字、0/负数、重复 ID 或超过 4 个；违反直接拒绝动作，**绝不退化为文生图**）。
     - 提示词 `prompt.trim()` 长度必须在 `2..1500` 之间。

### 4.2 统一生图执行器 `executeDrawAction(request, context)`

`request.source` 明确区分 4 种来源：
- `'mentioned'`：群友 `@bot` / 外号明确要求画图或改图
- `'edit_reply'`：群友回复本 bot 生成图并被判为 `edit`
- `'unmentioned_request'`：未点名泛泛求图（如「谁能画只猫」），由 Gate 判为 `scene === 'image_request'`
- `'proactive_meme'`：主动插话时自主配梗图，由 Gate 判为 `scene === 'image_meme'`

执行器按顺序做 6 道独立校验：
1. **渠道与按来源分层的开关校验**：
   - 必须已配置 `IMAGE_API_BASE` 与 `IMAGE_API_KEY`；
   - `GROUP_AUTO_IMAGE_ENABLE === true`；
   - 若 `source === 'unmentioned_request'`：必须满足 `ENV.IS_POLLING_MODE && ENV.GROUP_PROACTIVE_ENABLE && !ENV.GROUP_PROACTIVE_DRY_RUN && ENV.GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE`；
   - 若 `source === 'proactive_meme'`：必须满足 `ENV.IS_POLLING_MODE && ENV.GROUP_PROACTIVE_ENABLE && !ENV.GROUP_PROACTIVE_DRY_RUN && ENV.GROUP_AUTO_IMAGE_PROACTIVE_ENABLE`；
   - （上述两条彼此独立：开启 `GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE` 且关闭 `GROUP_AUTO_IMAGE_PROACTIVE_ENABLE` 时，泛泛求图放行、自主配图拒绝。）
2. **输入边界与防注入校验**：群聊消息、历史、昵称与引用均用数据分隔符封装；非明确绘图场景拒绝意外触发。
3. **同话题底图越界校验**（`mode === 'edit'` 时）：
   - 仅从本次请求构造的同 `botId:chatId:threadId` 可见图片索引表取图；
   - 相册展开合并去重后最多 4 张；任意指定 `msg_id` 缺失、跨群或跨话题 → **直接中止，绝不退化为文生图**。
4. **主动任务二次过期检查**：仅对 `unmentioned_request` / `proactive_meme`，在真正预占扣费前再次确认未静音、未被取消、未被新被动请求抢占。
5. **同步互斥 + 原子预占与幂等检查**（见第 5 节）。
6. **生图、发图、登记与回写**：`upload_photo` → 逐张下载底图（全败则释放预占）→ `loadImageGen().request(...)` → `sendPhoto` → `recordGeneratedImage` → 回写群聊流 → 终态结算。

---

## 5. 并发安全、配额预算与持久化

### 5.1 统一配额池与三态预占
- **共享池**：群友模式下的自然语言文生图、自然语言改图、回复 bot 生成图改图，共用按 `${botId}:${chatId}` 聚合（**跨话题共享**）的滚动 1 小时（默认 3 张）与滚动 24 小时（默认 12 张）配额，以及单用户冷却（默认 60s）。显式 `/img`、`.生图` 保留原有语义，可通过 `GROUP_IMAGE_BUDGET_INCLUDE_COMMANDS`（默认 `false`）选择是否合池。
- **原子预占与终态结算**：
  1. 幂等键：`botId:chatId:triggerMessageId(或 media_group_id)`，同请求不重复扣费。
  2. per-chat 互斥锁内先校验额度并写入 `status = 'reserved'`，再离开临界区执行耗时下载与模型调用。
  3. 终态：
     - **确认未提交上游模型即失败**（校验不通过 / 底图下载全败 / 发起 `fetch` 前取消）→ 释放为 `released`。
     - **上游成功返回** → 标记 `committed`（即使后续 Telegram `sendPhoto` 失败，模型已计费，保持 `committed`）。
     - **已发给上游但超时/断连** → 标记 `uncertain`（占用额度且**不自动盲重试**）。
- **重启持久化与存储告警**：
  - 配额记录、幂等记录、Gate 预算与 `.闭嘴` 静音期持久化至 `ENV.DATABASE`。
  - `packages/apps/local/src/index.ts` 启动时检测：若 `ENV.GROUP_COMPANION_ENABLE && config?.database?.type === 'memory'`，输出 `console.warn('[companion] 当前数据库为 memory，容器重启后生图配额与静音状态将丢失，建议改用 sqlite / local / redis')`。
  - 多实例限制说明：当前互斥锁保障单 Docker 实例强一致；未来多实例需切换 Redis Lua/SQLite 事务锁。

### 5.2 Gate 独立预算与影子模式费用口径
- **Gate 独立硬上限**（超限仅暂停该群主动评估，不影响 `@bot` / 外号 / 命令）：
  - `GROUP_PROACTIVE_GATE_MAX_PER_HOUR`（默认 `20`）
  - `GROUP_PROACTIVE_GATE_MAX_PER_DAY`（默认 `150`）
  - `GROUP_PROACTIVE_GATE_DAILY_TOKEN_CAP`（默认 `200000`，优先取上游 `usage.total_tokens`，缺失时按字符估算兜底）
- **影子模式（`GROUP_PROACTIVE_DRY_RUN=true`）明确口径**：
  - **零**群内发送、**零**主模型第二阶段回答生成、**零**付费绘图、**零**发言配额与生图配额扣减；
  - **Gate 评估本身仍会产生模型请求**，必须如实计入上述 Gate 调用次数与 token 上限（尤其 `GROUP_PROACTIVE_GATE_MODEL` 留空复用主聊天模型时，仅跳过第二阶段生成，达到 Gate 上限即停止评估）。
- **日志隐私**：默认仅记录结构化计数与元数据（`candidates` / `gate_calls` / `tokens` / `scene` / `score` / `cancel_reason` / `sent_count`），不落盘群聊正文。

---

## 6. 群聊流上下文、话题隔离与回写规范

- **隔离键**：`feedKey = `${botId}:${chatId}:${message_thread_id ?? 0}``（严格隔离 bot、群和 Forum 话题；群级配额与静音按 `${botId}:${chatId}` 跨话题共享）。
- **容量与排序**：每话题最多 `25` 条、`30` 分钟内，按 `(date, message_id)` 升序，超字符预算（~2500 字符）裁最早条目。
- **唯一用户入流点**：`CompanionRouter`（位于 `CommandHandler` 之后），按 `message_id` 幂等写入，确保命令正文与未过白名单消息不污染流。
- **Bot 自身回写**：仅在最终正文或图片确认送达（`resp.ok && json.ok`）后按 `result.message_id` 回写，排除占位、预览、错误文本与命令配置回显；发图成功时同时记录 caption 与精简画面摘要。
- **视觉按需加载**：`GROUP_COMPANION_VISION_IMAGES` 默认 `0`，群聊流图片仅以 `[图#msg_id]` 展示，明确引用或本轮自带图时才按需下载。

---

## 7. 主动插话引擎与人设风格

### 7.1 四层漏斗流程
1. **第 0 层（0 Token）**：检查 polling 模式、群友与主动开关、静音期、无意义短刷屏过滤、话题并发锁、冷却期（基础 300s；无人回应逐次翻倍 `300s → 600s → 1200s`，有人接话即恢复）、小时主动发言上限与 Gate 上限。
2. **第 1 层（0 Token）**：5 秒防抖合并连发碎句，记录首批消息到达时间 `firstArrivedAt`；期间出现 `@bot` / 外号 / 静音则立即取消。
3. **第 2 层（Gate 轻量评估，计入 Gate 预算）**：
   - 输出严格 JSON：`{ scene, score, reply_to_msg_id, wait_for_human, need_image, reason }`。
   - `score < 85` → 静默结束。
   - `DRY_RUN=true` → 写结构化观测日志后直接结束（不进第 3 层，不扣发言/生图额度）。
   - `scene === 'question_unanswered' && wait_for_human` → 补等 `max(0, 15s - (now - firstArrivedAt))`，期间真人回复即取消，不抢答。
   - `scene === 'image_request'` → 校验 `GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE`；`scene === 'image_meme'` → 校验 `GROUP_AUTO_IMAGE_PROACTIVE_ENABLE`。
4. **第 3 层（主模型生成 + 二次过期复检 + 最终弃权）**：
   - 生成前/绘图前/发送前均复检任务未过期、未静音、未被点名；
   - 主模型可输出 `[SKIP]` 临门弃权；
   - 异常只写日志，绝不往群里发 `Error:`。

### 7.2 人设与轻量发送模式
- 私聊保持原有 `SYSTEM_INIT_MESSAGE`（格赖斯高效助手）；群友模式独立使用 `GROUP_PERSONA_PROMPT`（默认内置「**靠谱懂王 + 轻松捧哏**」：技术/事实问题一针见血不瞎编，闲聊吐槽 1~3 句顺手接梗，禁止客服腔与 AI 味）。
- 群友模式发送：不发「正在处理中」、关闭流式编辑、短回复不套折叠块（仅 ≥ 500 字符干货折叠）、主动插话耗时过短时补 1.5~2.5s 自然节奏延迟。

---

## 8. 配置项定稿一览

| 配置项 | 定稿默认值 | 说明 |
| --- | --- | --- |
| `GROUP_COMPANION_ENABLE` | `false` | 总开关 |
| `GROUP_COMPANION_CHATS` | `""` | 必须显式配置群 `chat_id`（留空默认不开） |
| `GROUP_COMPANION_ALIASES` | `""` | 句首外号/昵称（逗号分隔） |
| `GROUP_PROACTIVE_ENABLE` | `false` | 主动插话总开关 |
| `GROUP_PROACTIVE_DRY_RUN` | `true` | 影子模式（零发送/零主模型/零绘图，Gate 仍计入 Gate 预算） |
| `GROUP_PROACTIVE_GATE_MODEL` | `""` | Gate 轻量模型（留空复用主聊天模型） |
| `GROUP_PROACTIVE_SCORE_THRESHOLD` | `85` | 0~100 触发门槛 |
| `GROUP_PROACTIVE_DEBOUNCE_MS` | `5000` | 碎句合并等待（ms） |
| `GROUP_PROACTIVE_UNANSWERED_DELAY_SEC` | `15` | 从问题到达起累计等待真人抢答的秒数 |
| `GROUP_PROACTIVE_COOLDOWN_SEC` | `300` | 主动发言基础冷却（秒），无人回应翻倍 |
| `GROUP_PROACTIVE_MAX_PER_HOUR` | `5` | 单群每小时主动发言上限（跨话题共享） |
| `GROUP_PROACTIVE_GATE_MAX_PER_HOUR` | `20` | Gate 每小时调用上限 |
| `GROUP_PROACTIVE_GATE_MAX_PER_DAY` | `150` | Gate 每天调用上限 |
| `GROUP_PROACTIVE_GATE_DAILY_TOKEN_CAP` | `200000` | Gate 每天 token 上限 |
| `GROUP_PROACTIVE_RECENT_LIMIT` | `25` | 单话题近期群聊流最大条数 |
| `GROUP_PROACTIVE_WINDOW_MINUTES` | `30` | 单话题近期群聊流窗口（分钟） |
| `GROUP_TOOL_MODE` | `prompt` | `prompt`（默认，兼容所有中转）\| `native` |
| `GROUP_AUTO_IMAGE_ENABLE` | `true` | 被点名自然语言生图 & 回复改图（仅已启用群） |
| `GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE` | `false` | 未点名泛泛求图独立开关 |
| `GROUP_AUTO_IMAGE_PROACTIVE_ENABLE` | `false` | 主动插话自主配梗图独立开关 |
| `GROUP_IMAGE_BUDGET_INCLUDE_COMMANDS` | `false` | `/img`、`.生图` 是否合入同一自然语言生图配额 |
| `GROUP_AUTO_IMAGE_MAX_PER_HOUR` | `3` | 单群滚动 1 小时上限（含回复改图，跨话题共享） |
| `GROUP_AUTO_IMAGE_MAX_PER_DAY` | `12` | 单群滚动 24 小时上限（含回复改图，跨话题共享） |
| `GROUP_AUTO_IMAGE_COOLDOWN_SEC` | `180` | 主动生图最小间隔（秒） |
| `GROUP_AUTO_IMAGE_USER_COOLDOWN_SEC` | `60` | 单用户自然语言生图/改图冷却（秒） |
| `GROUP_COMPANION_VISION_IMAGES` | `0` | 主动插话附带近期群图数（默认 0，试开上限 1） |
| `GROUP_PERSONA_PROMPT` | `""` | 自定义群友提示词（留空用内置默认版） |

管理员群内运维命令：`.闭嘴 [分钟]`（默认 60 分钟，持久化静音并取消待发任务）、`.说话`、`.群友状态`。

---

## 9. 模块结构与分阶段验收清单

### 9.1 模块清单
- `config/config.ts`：新增第 8 节配置项
- `apps/local/src/index.ts`：`GROUP_COMPANION_ENABLE && database.type === 'memory'` 启动告警
- `telegram/handler/index.ts`：在 `CommandHandler` 与 `ImageEditHandler` 之间挂载 `CompanionRouter`
- `telegram/handler/group.ts`：别名唤醒 + 未点名消息仅打标（不写流、不起异步任务）
- `telegram/command/companion.ts`：`.闭嘴` / `.说话` / `.群友状态`
- `telegram/sender/index.ts`：成功送达最终消息回写钩子
- `telegram/chat/index.ts`：`companion` 发送模式
- `telegram/companion/`：`index.ts`、`feed.ts`、`edit-intent.ts`、`draw-parser.ts`、`draw-executor.ts`、`budget.ts`、`scheduler.ts`、`gate.ts` 及全套单测

### 9.2 分阶段实施与验收标准
1. **Stage 1（群聊流、话题隔离与被动回答）**：
   - 私聊、未启用群、其他 bot 命令、`/img`、`.生图`、`/av`、`/clear` 零回归；
   - 同一消息重复投递两次，群聊流仅出现一份，且命令正文不进入群聊流；`GROUP_PROACTIVE_ENABLE=false` 时普通群消息仍正常入流；
   - Forum 两话题聊天与发图完全隔离；只回写最终成功消息。
2. **Stage 2（明确求图、回复改图意图分类与原子配额）**：
   - 业务单测覆盖全部 9 组解析器输入 + 4 组回复改图意图场景（不改 `AI_COMPANION_REVIEW/v1/` 旧快照）；
   - 独立开关验收：`UNMENTIONED_ENABLE=true, PROACTIVE_ENABLE=false` 时，`unmentioned_request` 放行、`proactive_meme` 拒绝；
   - 越界/不存在/空引用拒绝执行且不退化为文生图；
   - 剩 1 额度并发 2 请求仅发起 1 次上游调用；重复相册不重扣；底图失败释放预占；模型超时记 `uncertain` 不盲重试；使用持久化存储验证重启后额度仍生效。
3. **Stage 3（管理员控制与主动影子模式）**：
   - 可控时钟测：4 条碎句只评估 1 次、真人抢答取消、生成中被 `@bot` 或 `.闭嘴` 取消；
   - `SAFE_MODE=false` 下重投仍被强制认领拦截；KV 写入异常时停止调度不落入聊天；
   - `DRY_RUN=true` 零发送、零主模型回答、零绘图、零发言/生图配额扣减，且 Gate 调用正常计入 Gate 预算、触达上限即暂停。
4. **Stage 4（真群灰度放开）**：
   - 前置：BotFather `/setprivacy → Disable` 并重新拉 bot 进群；
   - 顺序：影子模式观察 → 仅主动文本 → 开放 `GROUP_AUTO_IMAGE_UNMENTIONED_ENABLE` → 最后按需评估 `GROUP_AUTO_IMAGE_PROACTIVE_ENABLE` 与 `VISION_IMAGES=1`。
