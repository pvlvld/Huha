/** What a button of the menu changes: how it is written into the callback data, and what else has to follow. */
import { clamp } from "../clamp";
import type { BooleanSettingKey, ChatSettings } from "../chat-settings.types";
import type { BotRight } from "../chat-settings.texts";

export type IChange = Partial<ChatSettings>;

const WEEK_IN_MINUTES = 7 * 24 * 60;

// Telegram restricts forever when the term is under 30 seconds or over 366 days, which is stored as 0.
// https://core.telegram.org/bots/api#restrictchatmember
const restrictionTime = (seconds: number) => (seconds > 29 && seconds <= 31622400 ? seconds : 0);

/** Brings a number, typed or from a button, into the allowed values. */
export const allowed = {
    reply_ttl: (seconds: number) => clamp(seconds, 5, 1800),
    ru_threshold: (amount: number) => clamp(amount, 1, 100),
    ru_restrict_time: restrictionTime,
    media_restrict_time: restrictionTime,
    slow_mode_minutes: (minutes: number) => clamp(minutes, 0, WEEK_IN_MINUTES),
};

const RESTRICT_TYPES = ["off", "mute", "ban"];
const CHOICES = {
    ru_threshold_type: ["number", "percent"],
    ru_restrict_type: RESTRICT_TYPES,
    media_restrict_type: RESTRICT_TYPES,
};

type NumberKey = keyof typeof allowed;
type ChoiceKey = keyof typeof CHOICES;
type Key = BooleanSettingKey | NumberKey | ChoiceKey;

/** Callback data holds 64 bytes, so the names are short. Buttons already sent use them: do not reassign one. */
const CODES: Record<Key, string> = {
    ru_remove: "rr",
    ru_letters: "rl",
    ru_vocabulary: "rv",
    ru_translit: "rt",
    ru_preposition: "rp",
    restrict_hohol: "rh",
    ru_threshold_type: "ty",
    ru_threshold: "th",
    ru_restrict_type: "xr",
    ru_restrict_time: "tr",
    reply_send: "ws",
    reply_remove: "wr",
    reply_ttl: "wt",
    moderation_buttons: "wb",
    ignore_admins: "ia",
    ignore_roles: "ir",
    ignore_quoted: "iq",
    ignore_forward: "if",
    ignore_preposition_if_ua_letters: "ip",
    ignore_ua_letters: "iu",
    ignore_bel_letters: "ib",
    ignore_pol_letters: "il",
    ignore_cze_letters: "ic",
    stickers: "ms",
    gif: "mg",
    cas_check: "mc",
    media_restrict_type: "xm",
    media_restrict_time: "tm",
    slow_mode: "sl",
    slow_mode_minutes: "sm",
    slow_mode_notification: "sn",
    join_allow_uk: "ju",
    join_decline_ru: "jr",
    join_allow_other: "jo",
};
const KEYS = new Map(Object.entries(CODES).map(([key, code]) => [code, key as Key]));

export const encodeChange = (change: IChange) =>
    Object.entries(change)
        .map(
            ([key, value]) => `${CODES[key as Key]}=${typeof value === "boolean" ? +value : value}`,
        )
        .join(",");

function parseValue(key: Key, value: string) {
    if (key in CHOICES) return CHOICES[key as ChoiceKey].includes(value) ? value : undefined;
    if (key in allowed)
        return /^\d{1,9}$/.test(value) ? allowed[key as NumberKey](Number(value)) : undefined;
    return value === "1" ? true : value === "0" ? false : undefined;
}

/** Undefined when it is not a change: a client can send any data. */
export function decodeChange(text: string): IChange | undefined {
    const change: Record<string, unknown> = {};
    for (const pair of text.split(",")) {
        const [code, value = ""] = pair.split("=");
        const key = KEYS.get(code);
        const parsed = key && parseValue(key, value);
        if (key === undefined || parsed === undefined) return;
        change[key] = parsed;
    }
    return change as IChange;
}

/** The mute an admin gets at first. The stored time is "forever" until somebody picks one. */
export const FIRST_MUTE_SECONDS = 3600;

export const isFirstMute = (now: ChatSettings, change: IChange, kind: "ru" | "media") =>
    change[`${kind}_restrict_type`] === "mute" &&
    now[`${kind}_restrict_type`] === "off" &&
    !now[`${kind}_restrict_time`];

/** The change with everything that has to follow from it, or nothing when the chat already has all of it. */
export function completeChange(now: ChatSettings, change: IChange): IChange | undefined {
    const full: { -readonly [K in keyof ChatSettings]?: ChatSettings[K] } = { ...change };

    // Transliteration is checked by the dictionary, and the dictionary only together with the letters.
    if (change.ru_translit) full.ru_vocabulary = true;
    if (full.ru_vocabulary) full.ru_letters = true;
    if (change.ru_letters === false) full.ru_vocabulary = false;
    if (full.ru_vocabulary === false) full.ru_translit = false;

    for (const kind of ["ru", "media"] as const)
        if (isFirstMute(now, change, kind)) full[`${kind}_restrict_time`] = FIRST_MUTE_SECONDS;

    if (change.slow_mode && !(change.slow_mode_minutes ?? now.slow_mode_minutes))
        full.slow_mode_minutes = 5;

    const isNew = (Object.keys(full) as (keyof ChatSettings)[]).some((k) => full[k] !== now[k]);
    return isNew ? full : undefined;
}

/** The right the bot needs for what is being switched on. */
export function neededRights(change: IChange): BotRight[] {
    const rights: BotRight[] = [];
    if (change.ru_remove || change.stickers || change.gif || change.slow_mode)
        rights.push("can_delete_messages");
    if (
        change.cas_check ||
        (change.ru_restrict_type ?? "off") !== "off" ||
        (change.media_restrict_type ?? "off") !== "off"
    )
        rights.push("can_restrict_members");
    if (change.join_allow_uk || change.join_allow_other || change.join_decline_ru)
        rights.push("can_invite_users");
    return rights;
}
