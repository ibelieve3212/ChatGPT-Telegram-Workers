import type { Message } from 'telegram-bot-api-types';
import { ENV } from '#/config';
import { isGroupChat } from '../auth';

// Both call sites are downstream of WhiteListFilter.
export function companionEnabled(message: Message): boolean {
    return ENV.GROUP_CHAT_BOT_ENABLE && ENV.GROUP_COMPANION_ENABLE
        && isGroupChat(message.chat.type)
        && ENV.GROUP_COMPANION_CHATS.some(id => String(id) === String(message.chat.id));
}

export function stripAlias(text: string): string | null {
    const alias = ENV.GROUP_COMPANION_ALIASES.find(name => name && text.startsWith(name)
        && /^(?:$|[\s,，:：])/.test(text.slice(name.length)));
    return alias ? text.slice(alias.length).replace(/^[\s,，:：]+/, '') : null;
}
