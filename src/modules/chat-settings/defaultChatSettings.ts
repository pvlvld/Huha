export type RestrictType = "off" | "mute" | "ban";
export type ThresholdType = "number" | "percent";

export const DEFAULT_CHAT_SETTINGS = {
    reply_msg: [
        `%NAME%, тут спілкуються <a href="https://t.me/setlanguage/uk">Українською</a>.\n\nПричина: «%REASON%»`,
    ],

    reply_max_amount: 5,
    reply_max_length: 150,

    reply_send: true,
    reply_remove: true,
    // in seconds
    reply_ttl: 30,

    ignore_roles: false,
    ignore_admins: true,
    ignore_bel_letters: false,
    ignore_ua_letters: false,
    ignore_pol_letters: false,
    ignore_cze_letters: false,

    ru_remove: true,

    ru_threshold_type: "number" as ThresholdType,
    ru_threshold: 1,

    ru_letters: true,
    ru_vocabulary: true,
    ru_translit: false,

    ignore_quoted: true,
    ignore_forward: true,
    ignore_preposition_if_ua_letters: false,

    ru_preposition: false,
    restrict_hohol: false,

    ru_restrict_type: "off" as RestrictType,
    // in seconds
    ru_restrict_time: 0,

    join_allow_uk: false,
    join_allow_other: false,
    join_decline_ru: false,

    stickers: true,
    gif: true,

    media_restrict_type: "mute" as RestrictType,
    // in seconds
    media_restrict_time: 60,

    service_commands: false,

    moderation_buttons: true,

    del_fake_username: true,

    slow_mode: false,
    slow_mode_minutes: 0,
    slow_mode_notification: true,

    cas_check: true,
};

// Handed out as the settings of every chat that has none of its own.
Object.freeze(DEFAULT_CHAT_SETTINGS.reply_msg);
Object.freeze(DEFAULT_CHAT_SETTINGS);
