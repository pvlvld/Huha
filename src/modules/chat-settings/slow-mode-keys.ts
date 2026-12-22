export function getSlowModeRestrictionKeyBase(chat_id: number) {
    return `chat:${chat_id}:user_slow_mode:`;
}

export function getSlowModeRestrictionKey(chat_id: number, user_id: number) {
    return `chat:${chat_id}:user_slow_mode:${user_id}`;
}
