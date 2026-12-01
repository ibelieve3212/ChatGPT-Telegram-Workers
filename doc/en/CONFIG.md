# Configuration

It is recommended to fill in environment variables in the Workers configuration interface instead of directly modifying variables in the JS code.

## KV configuration

| KEY      | Description                                                                                                       |
|:---------|-------------------------------------------------------------------------------------------------------------------|
| DATABASE | First, create a KV. When creating it, the name can be arbitrary, but when binding it, it must be set as DATABASE. |

## System Configuration

The configuration that is common to each user can only be configured and filled in through the Workers configuration interface or toml, and it is not supported to modify it by sending messages through Telegram.

> `array string`:  An empty string in the array indicates that no value has been set. If a value needs to be set, it should be set as `'value1,value2'`, with multiple values separated by commas.

### Basic configuration

| KEY                       | Name                      | Default  | Description                               |
|---------------------------|---------------------------|----------|-------------------------------------------|
| LANGUAGE                  | Language                  | `zh-cn`  | Menu language                             |
| UPDATE_BRANCH             | Update branch             | `master` | Check the branch for updates              |
| CHAT_COMPLETE_API_TIMEOUT | Chat completion timeout ceiling | `60`      | Configured synchronous webhook ceiling in seconds; LLM work is capped at 40 seconds to leave time for Telegram delivery and the webhook response. |
| CHAT_FIRST_TOKEN_TIMEOUT | Text first-content timeout | `15`      | Seconds to wait for the first meaningful activity from a text request; only effective in stream mode (see STREAM_MODE). |
| OPTIONAL_IMAGE_FIRST_TOKEN_TIMEOUT | Optional-image first-content timeout | `10`      | Seconds to wait when the image is optional before retrying without it. |
| CHAT_STREAM_IDLE_TIMEOUT | Stream idle timeout | `15`      | Seconds without meaningful activity after streaming starts; meaningful activity resets the timer. |

### Telegram configuration

> Message rendering behaviour (expandable quote block, tables as lists, code blocks sent separately,
> link previews disabled, rich messages disabled) is fixed in code
> (`packages/lib/core/src/config/features.ts`) and is no longer exposed as configuration.

| KEY                       | Name                           | Default                                    | Description                                                                                                   |
|---------------------------|--------------------------------|--------------------------------------------|---------------------------------------------------------------------------------------------------------------|
| TELEGRAM_API_DOMAIN       | Telegram API Domain            | `https://api.telegram.org/`                | Telegram API domain                                                                                           |
| TELEGRAM_AVAILABLE_TOKENS | Available Telegram tokens.     | `''`(array string)                         | Telegram Tokens allowed to access, separated by commas when setting.                                          |
| DEFAULT_PARSE_MODE        | Default parsing mode.          | `HTML`                                     | Default message parsing mode (LLM markdown is converted to Telegram HTML for rendering).                     |
| DEBUG_MODE                | Debug mode.                    | `false`                                    | Controls flow-tracing logs (middleware chain, group @mention detection, request retries, and other `[diag]` logs). By default only error-level logs are printed. Set `true` when troubleshooting to enable full trace logging. |
| I_AM_A_GENEROUS_PERSON    | Allow everyone to use.         | `false`                                    | Is it allowed for everyone to use?                                                                            |
| CHAT_WHITE_LIST           | Chat whitelist                 | `''`(array string)                         | Allowed Chat ID Whitelist                                                                                     |
| ADMIN_USER_IDS            | Admin user IDs                 | `''`(array string)                         | Admin user ID whitelist (comma separated). Only these users can run admin commands (switch model, /system, etc.) in private chat or groups. When empty, falls back to group administrator check. |
| LOCK_USER_CONFIG_KEYS     | Locked user configuration key. | `OPENAI_API_BASE` | Configuration key to prevent token leakage caused by replacement.                                             |
| TELEGRAM_BOT_NAME         | Telegram bot name              | `''`(array string)                         | The Bot Name corresponding to the Telegram Token that is allowed to access, separated by commas when setting. |
| CHAT_GROUP_WHITE_LIST     | Group whitelist                | `''`(array string)                         | Allowed group ID whitelist.                                                                                   |
| GROUP_CHAT_BOT_ENABLE     | Whether to enable group bots.  | `true`                                     | Whether to enable group robots.                                                                               |
| GROUP_CHAT_BOT_SHARE_MODE | Group robot sharing mode       | `true`                                     | After opening, people in the same group use the same chat context.                                            |
| GROUP_TRIGGER_PREFIX | Group trigger prefix          | `.小助手`                                    | Messages starting with this prefix trigger the bot reply in groups, no @bot needed. A space or content right after the prefix both work; the prefix itself is not sent to the LLM. Set to empty string to disable prefix triggering. |
| TELEGRAM_IMAGE_TRANSFER_MODE | Image transfer mode         | `base64`                                    | How images are sent to the LLM: `base64` (bot downloads and base64-encodes) or `url` (passes the image URL directly). In `base64` mode, large images are encoded in chunks, bypassing the Workers call-stack limit. |
| TELEGRAM_PHOTO_SIZE_OFFSET | Photo size offset | `-1` | Telegram splits photos into multiple sizes (smallest first); which one is sent to the LLM. Default `-1` = largest (up to 1280px, best for vision/OCR); `0` = smallest (~90px, cheapest but unreadable); intermediate offsets like `-2` also work. Images sent as uncompressed files bypass this and always use the original (≤20MB, falls back to thumbnail beyond). |
| IMAGE_FIRST_TOKEN_TIMEOUT | Required-image first-content timeout | `30`                                        | Seconds to wait when the user explicitly requests vision/OCR or sends only an image; timeout is reported instead of silently retrying without the image. |
| HISTORY_IMAGE_PLACEHOLDER | History image placeholder | `''` (unset) | When set, **images in history messages are no longer sent to the LLM**; only the placeholder text is sent (saves tokens). Empty by default = historical images are sent as usual. Enabling also converts previously saved history at request time without rewriting old records, and converts newly saved turns, including image-only messages. Images explicitly attached or referenced in the current turn are still sent normally. |

> IMPORTANT: You must add the group ID to the whitelist `CHAT_GROUP_WHITE_LIST` to use it, otherwise anyone can add your bot to the group and consume your quota.

> IMPORTANT: Due to Telegram's privacy and security policies, if your group is a public group or has more than 2000 members, please set the bot as an `administrator`, otherwise the bot will not respond to chat messages with `@bot`.

> IMPORTANT: You must set `/setprivacy` to `Disable` in `botfather`, otherwise the bot will not respond to chat messages with `@bot`.

#### Lock configuration `LOCK_USER_CONFIG_KEYS`

> IMPORTANT: If you encounter the error "Key XXX is locked", it means that your configuration is locked and needs to be unlocked before modification.

The default value of `LOCK_USER_CONFIG_KEYS` is `OPENAI_API_BASE`. To prevent the API BASE URL from being replaced via runtime config writes and causing token leakage, `OPENAI_API_BASE` is locked by default. If you want to unlock it, remove it from `LOCK_USER_CONFIG_KEYS`.

### History configuration

| KEY                | Name                                  | Default      | Description                                                                        |
|--------------------|---------------------------------------|--------------|------------------------------------------------------------------------------------|
| AUTO_TRIM_HISTORY  | Automatic trimming of message history | `true`       | Automatically trim messages to avoid the 4096 character limit                      |
| MAX_HISTORY_LENGTH | Maximum length of message history     | `20`         | Maximum number of history entries. With `AUTO_TRIM_HISTORY=true`, zero or negative disables history replay and saving; explicit references remain available. |
| MAX_TOKEN_LENGTH   | Maximum token length                  | `-1` (uncut) | At the current model price, it only requires trimming the number of message items. |
| SESSION_IDLE_TIMEOUT | Session idle auto-reset (seconds)     | `1800`       | **Group chats only.** Start a new session after this many seconds idle, avoiding forced coupling with old context. `0` to disable. Private chats are unaffected by default (resuming an earlier topic after a pause is natural in 1v1); see `SESSION_IDLE_TIMEOUT_PRIVATE` for private chats. |
| SESSION_IDLE_TIMEOUT_PRIVATE | Private chat idle reset (seconds) | `0` (off) | Whether private chats also auto-reset after idle. Default `0` keeps private history; set a positive number of seconds to enable (e.g. `86400` starts a fresh session when returning the next day). |
| CLEAR_ALSO_RESETS_HISTORY | `/clear` also resets history     | `true`       | Whether `/clear` also clears conversation history (equivalent to `/new`). `false` only deletes on-screen messages. |

Messages without a reply use the session history. A reply to this bot's text answer uses the answer's message ID to find the corresponding turn and follows explicit reply links. If that turn is unavailable, the bot uses the referenced content provided by Telegram according to the settings below. Those settings also control the referenced message and discussion chain when replying to other users. Any selected quote is sent with the current question. Completed turns are saved to session history.

Completed turns are stored separately and ordered by request ingress time (then by the question's message ID within the same millisecond), instead of overwriting a shared history snapshot. Existing history remains readable without manual migration or clearing. `/new`, `/clear` with history reset enabled, and idle resets establish persistent boundaries that exclude late older turns. `/clear all` can reset history even without an on-screen reply index and remains silent on success.

Turns are saved only after Telegram confirms delivery of the complete answer, including separate code blocks. Placeholders, stream previews and undelivered complete answers do not enter model history. The clear index is separate: reply groups are stored independently, and clearing marks only confirmed-deleted message IDs instead of overwriting a shared snapshot. Existing indexes remain readable without migration. `/clear N` counts distinct message IDs and remains silent on success.

Workers KV is still eventually consistent: requests in different regions may briefly miss a newly completed turn or reset marker. Synchronous in-process claims and persisted per-message records suppress duplicate deliveries, but do not provide a cross-instance atomic lock or exactly-once Telegram processing. Docker SQLite/Redis use the same per-turn semantics. Resetting history does not cancel in-flight model requests, so older replies may still appear later.

### Feature configuration

| KEY                   | Name                    | Default            | Description                                                 |
|-----------------------|-------------------------|--------------------|-------------------------------------------------------------|
| HIDE_COMMAND_BUTTONS  | Hide command buttons    | `''`(array string) | Need to re-initiate after modification                      |
| SHOW_REPLY_BUTTON     | Show quick reply button | `false`            | Whether to display the quick reply button                   |
| EXTRA_MESSAGE_CONTEXT | Extra message context   | `true`             | Includes the replied-to message's text and photos, also as a fallback when a bot answer has no matching turn. The album cache can supply the other photos in a referenced album. User-selected quotes are sent regardless of this setting. |
| REPLY_THREAD_CONTEXT  | User discussion context | `true`          | For replies to other users, follows actual reply links and includes user messages in chronological order. Disable privacy mode via BotFather `/setprivacy` (or make the bot an admin) to see all messages in the chain. This cache is cleared on restart. Links between the bot's own turns are stored with session history. |
| IMAGE_EDIT_ON_REPLY   | Edit generated image by replying | `true`   | Reply to an image the bot itself sent (a `/img`, `.生图` or previous edit result) with your change request to edit it directly (image-to-image) without any command; the result can be replied to again for chained editing. Only images with a persisted generation-source record qualify. Ordinary plugin photos, other users' images and unmarked older images use normal chat; explicit `.生图 change request` editing remains available. |
| STREAM_MODE           | Stream mode             | `true`             | Typewriter mode. Note: some API relay channels are pseudo-streaming (they buffer the full response and send it at once), so stream mode gives no typewriter effect yet still enables the CHAT_FIRST_TOKEN_TIMEOUT check, causing frequent "first content timeout" errors on such channels. Set to `false` when using such a channel. |
| SAFE_MODE             | Message deduplication   | `true`             | Stores each message independently for 48 hours, claims it synchronously before the deduplication check's first `await` in the process, and reads legacy ID arrays. First deliveries racing across instances remain subject to KV eventual consistency. Albums still select one route when disabled. |
| DEBUG_MODE            | Debug mode              | `false`            | When enabled, the latest message will be saved              |
| DEV_MODE              | Development mode        | `false`            | When enabled, more debugging information will be displayed  |

## Global configuration

Configuration modified by admins via Telegram commands (`/models`, `/imgmodels`) is stored in a **global KV key** (`global_config:{bot_id}`) and **shared across all private chats and group chats**. Regular users cannot view or modify these configs.

Environment variables (Workers config UI) serve as defaults; the global KV config has higher priority (overrides defaults). All `xxx_MODELS_LIST` can be a URL or a JSON array string.

### General configuration

| KEY                          | Name                                     | Default  | Description                                                                |
|------------------------------|------------------------------------------|----------|----------------------------------------------------------------------------|
| AI_PROVIDER                  | AI provider                              | `auto`   | Options `auto, openai` (this fork keeps only OpenAI-compatible format)     |
| AI_IMAGE_PROVIDER            | AI image provider                        | `auto`   | Options `auto, openai`                                                    |
| AV_SYNOPSIS                  | Show a synopsis on the card | `true`   | Fetches one Chinese synopsis sentence from airav (per card, ~1s). If it fails (404 / Cloudflare) the line is omitted and the card still renders. |
| AV_MIN_SCORE                 | Minimum score                | `0`      | Only recommend videos with at least this score. Raise it to only surface top-rated picks (`300`+ is essentially the top tier). |
| AV_MAX_TAGS                  | Max tags on the card         | `6`      | How many category tags to print. |
| AV_MAX_ACTORS                | Max actors on the card       | `3`      | How many performers to print (female performers first; all when the site does not label gender). |
| AV_USE_LUCKY_POOL            | Default picks from the lucky pool | `true`   | `true`: plain `/av` picks from the site's "what to watch today" pool (~529 titles); any filter switches to the full library (32,000+). Falls back to the full library when the pool cannot be fetched. |
| AV_TIMEOUT                   | Request timeout              | `20`     | Timeout per data request, in seconds. |
| AV_REQUEST_DELAY             | Minimum request interval     | `300`    | Minimum gap between data requests, in milliseconds. A command makes five or six requests; 300ms is polite enough. |
| AV_DELETE_COMMAND            | Delete the command message   | `false`  | `false` (default) keeps the `/av` message, with the card replying to it — same as `/img`, and you can still see what was queried. `true` removes it after the card is sent so groups stay tidy (the card's reply header then shows "original message deleted"). |
| AV_SPOILER                   | Spoiler-cover the artwork    | `true`   | Blurs the cover until tapped. The cover is downloaded and uploaded as bytes so `has_spoiler` is not lost on the URL path; falls back to the URL if the download fails. |
| AV_LTX_FILE                  | ed2k index file              | `''`                                       | Source of the ed2k section on the card: a local JSON file (`{normalized-code: [ed2k...]}`, same name and format as `jr_av.py`'s `jr_ltx.json`). `/av` only reads it, never fetches. When empty or missing the card still renders, just without the ed2k section. Inert on Workers (no filesystem). Refresh steps are in the "ed2k index" section of `LOCAL.md` |
| SYSTEM_INIT_MESSAGE          | Default initialization message.          | `null`   | Automatically selected from `LANGUAGE` (four built-in languages under `packages/lib/core/src/i18n/`); an explicit value takes precedence. The default prompt asks for: lead with the conclusion, expand in decreasing order of importance, short headings or bullets, the first two lines standing alone, citations at the end of the sentence as `[1](url)`, no trailing reference list, no duplicated bare URLs, and never mentioning the rules. See `SYSTEM_PROMPT_MODE` for how it is sent |
| SYSTEM_PROMPT_MODE           | How the system prompt is sent            | `system` | `system`: sent as a standard system-role message (best compatibility); `prepend`: merged into the beginning of the last user message (only at request time, never written to history). ⚠️ Some relay channels (e.g. gpt-free) silently drop system messages — such channels require `prepend`, otherwise `SYSTEM_INIT_MESSAGE` has no effect |
| ~~SYSTEM_INIT_MESSAGE_ROLE~~ | ~~Default initialization message role.~~ | `system` | Deprecated                                                                 |

### OpenAI-compatible channel (chat)

| KEY                     | Name                    | Default                     |
|-------------------------|-------------------------|-----------------------------|
| OPENAI_API_KEY          | OpenAI API Key          | `''`(array string)          |
| OPENAI_CHAT_MODEL       | OpenAI Model            | `gpt-4o-mini`               |
| OPENAI_API_BASE         | OpenAI API BASE         | `https://api.openai.com/v1` |
| OPENAI_API_EXTRA_PARAMS | OpenAI API Extra Params | `{}`                        |
| OPENAI_CHAT_MODELS_LIST | List of OpenAI Models   | `''`                        |

Chat context is sent in the request's `messages` array.

### Image generation channel (independent)

The image generation channel is configured **independently** from the chat channel and can point to a different API. The `/img` command is only enabled after `IMAGE_API_BASE` and `IMAGE_API_KEY` are configured; otherwise it reports that image is disabled.

| KEY                | Name           | Default         | Description                                      |
|--------------------|--------------|-------------|-----------------------------------------|
| IMAGE_API_BASE     | Image API Base | `''`        | Base URL of the image channel (e.g. `https://apihub.agnes-ai.com/v1`) |
| IMAGE_API_KEY      | Image API Key  | `null`      | API Key of the image channel                           |
| IMAGE_MODEL        | Image model name        | `''`        | Default image model (e.g. `agnes-image-2.5-flash`)      |
| IMAGE_MODELS_LIST  | Image model list        | `''`        | Model list switchable via `/imgmodels`. When empty, automatically splices `${IMAGE_API_BASE}/models` to fetch all upstream models (unfiltered, you must pick image models yourself); can also be a URL or JSON array |
| IMAGE_SIZE         | Image size         | `1024x1024` | Generated image size                                 |

> **Reply to edit**: once the image channel is configured, you can simply reply to an image the bot generated (`.生图`/`/img` result) with your change request to keep editing it (via `/images/edits`, image-to-image) — no need to type `.生图` again. The edited result is also a bot-sent image, so you can chain "reply to the previous image → keep changing it" indefinitely.
> **Constraint**: automatic editing requires a persisted generation-source record; ordinary plugin photos are not treated as generated images. Older images without this record cannot be classified automatically, but can still be edited by explicitly replying with `.生图 change request`. Set `IMAGE_EDIT_ON_REPLY=false` to disable automatic editing.
> **Command-based editing**: you can also be explicit — reply to any image (including your own uploads and **static `.webp` stickers**) with `.生图 remove the car` and that image becomes the base for the instruction. Since the command is an explicit intent, the image source is not restricted; without a reply, `.生图` still does plain text-to-image. ⚠️ Animated stickers (`.tgs`), video stickers (`.webm`) and GIFs cannot be decoded into a still image — the bot will tell you to send a screenshot instead.

Albums are collected before group-trigger filtering and command routing, then follow only one command, automatic-edit or chat route. An explicit image command in the collected album takes priority; `/chat` and group-prefix vision requests also receive the whole collected album. A bare image is no longer treated as image-generation material: private-chat images go straight to a vision reply, and group images are answered after an @mention, a reply to the bot, or the trigger prefix; only untriggered group messages (single image or album) stay silent. A caption containing `.生图`/`/img` still takes priority and uses the image as the reference. The default quiet window is 1.5 seconds. Members arriving after execution only update the cache, never rerun the route or amend an already-issued model request. A late explicit caption can trigger an album that was not triggered before. Album and reply-chain memory caches are lost on restart; older album references fall back to the single image provided by Telegram. The directly referenced image takes priority over distant ancestors.

Slow commands and automatic image edits share one placeholder. Short deletion 429s are retried within a limit; placeholders that still cannot be deleted remain in the `/clear` index. Long streams edit one truncated preview and split the complete answer only at final delivery. Command arguments accept spaces, newlines or tabs, and slash-command `@bot` suffixes are checked consistently in private and group chats. New text, photo and command-menu messages, plus chat actions, explicitly carry `message_thread_id` in forum topics.

## Command

| Command    | Description                                                             | Example                                                           |
|:-----------|:------------------------------------------------------------------------|:------------------------------------------------------------------|
| `/help`    | Get command help.                                                       | `/help`                                                           |
| `/new`     | Initiate a new conversation.                                            | `/new`                                                            |
| `/start`   | Get your ID and start a new conversation.                               | `/start`                                                          |
| `/chat`    | Chat directly with the bot (use the rest of the command as the message).| `/chat hello`                                                     |
| `/img`     | Generate an image (all users, auto-enabled after image channel is configured). **When replying to an image, it edits that image instead** | `/img image description` / reply to an image with `/img remove the car` |
| `.生图`     | Chinese alias for `/img`, same function (not in menu, type manually to trigger). | `.生图 image description` / reply with `.生图 remove the car` |
| `/clear`   | Clear bot replies (admin/group admin)                                  | Reply to a bot message and send `/clear` to remove its whole split group; or `/clear N` to clear the last N messages; `/clear all` to clear all. |
| `/version` | Get the current version number and determine if an update is needed (admin menu). | `/version`                                                        |
| `/system`  | View some current system information (admin menu).                      | `/system`                                                         |
| `/models`  | View/switch chat model (admin only)             | `/models` After that, select the model through the built-in menu. |
| `/imgmodels`  | View/switch image model (admin only)             | `/imgmodels` After that, select the model through the built-in menu. |
| `/echo`    | Echo message JSON (admin only, for debugging).                       | `/echo`                                                           |

> **Permission note**: When `ADMIN_USER_IDS` is set, admin commands `/version` `/system` `/models` `/imgmodels` `/echo` are only allowed for users in the `ADMIN_USER_IDS` whitelist (applies to both private chat and groups, manual input is still auth-checked). When not configured, groups fall back to group admin/owner check, private chat is denied.
>
> **Command menu (Plan B)**: Group chats show no slash-command menus at all (all slash commands need to be typed manually or used via inline buttons). In private chats, regular users see the regular command menu (`/help` `/new` `/start` `/clear` `/img` etc.); after a whitelisted user sends a message in a private chat, the bot automatically sets a complete menu (including admin commands) for that user via `BotCommandScopeChat`, so only whitelisted users see admin commands like `/system`, `/models`, `/imgmodels`, `/echo`.

## Custom command

In addition to the commands defined by the system, you can also customize shortcut commands, which can simplify some longer commands into a single word command.

Custom commands use environment variables to set `CUSTOM_COMMAND_XXX`, where XXX is the command name (triggered by typing `/XXX` exactly), and the value is a fixed command text (fixed arguments allowed). When a message's text exactly matches the command name, the bot replaces the whole message with the value and processes it as a system command.

Note: this is a whole-message to fixed-value replacement; dynamic arguments after the command are not supported (use the original command directly when arguments are needed).

Here are some examples of custom commands.

| Command                | Value                       | Effect                       |
|------------------------|-----------------------------|------------------------------|
| CUSTOM_COMMAND_models   | `/models`                   | Open the model switch menu   |
| CUSTOM_COMMAND_new      | `/new`                      | Start a new conversation     |
| CUSTOM_COMMAND_beach    | `/img moonlight beach`      | One-tap demo image           |

If you are using TOML for configuration, you can use the following method:

```toml
CUSTOM_COMMAND_models = '/models'
CUSTOM_COMMAND_new = '/new'
CUSTOM_COMMAND_beach = '/img moonlight beach'
```

## Custom commands description

If you want to add help information for a custom command, you can use environment variables to set `COMMAND_DESCRIPTION_XXX`, where `XXX` is the name of the command, such as `COMMAND_DESCRIPTION_beach`, and the value is the description of the command, such as `One-tap demo image`. This way, you can use `/help` to view the help information for the custom command.

The following are some examples of custom command help information.

| Command                     | Value                                            |
|-----------------------------|--------------------------------------------------|
| COMMAND_DESCRIPTION_models   | Open the model switch menu.               |
| COMMAND_DESCRIPTION_new      | Start a new conversation.                 |
| COMMAND_DESCRIPTION_beach    | One-tap demo image.                       |

If you are using TOML for configuration, you can use the following method:

```toml
COMMAND_DESCRIPTION_models = 'Open the model switch menu.'
COMMAND_DESCRIPTION_new = 'Start a new conversation.'
COMMAND_DESCRIPTION_beach = 'One-tap demo image.'
```

If you want to bind custom commands to the menu of Telegram, you can add the following environment variable `COMMAND_SCOPE_beach = "all_private_chats,all_group_chats,all_chat_administrators"`, so that the plugin will take effect in all private chats, group chats and groups.

## Model List

Supports using the `/models` (chat models) and `/imgmodels` (image models) commands to get a list of supported models and switching between them via menu selections.
The supported configuration items for the models list are of type URL or json array. If it is a URL, the list of models will be requested automatically, if it is a json array, the array will be used directly.
When the model list configuration is empty, the URL for fetching the model list will be automatically spliced according to its base api by default.

| Type | Configuration Key | Automatically generated value                      |
|------|---------------------|-------------------------------|
| Chat model | OPENAI_CHAT_MODELS_LIST | `${OPENAI_API_BASE}/models`  |
| Image model | IMAGE_MODELS_LIST   | `${IMAGE_API_BASE}/models` (auto-spliced when empty, unfiltered, pick image models yourself)   |
