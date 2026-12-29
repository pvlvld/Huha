/** The screens of the settings, each as the HTML of a rich message. Nothing here reads or changes anything. */
import { createHash } from "node:crypto";
import Escape from "../../../core/escape";
import type { IAdminGroups } from "../../chats";
import { type BotRight, RIGHT_NAMES } from "../chat-settings.texts";
import type { BooleanSettingKey, ChatSettings } from "../chat-settings.types";
import { encodeChange, type IChange } from "./change";
import type { InputId } from "./inputs";

export interface IChatView {
    chat_id: number;
    title: string;
    settings: ChatSettings;
    /** What the bot needs and does not have. */
    missing: BotRight[];
    /** The other chats of the admin, to copy from. */
    others: IAdminGroups;
    /** Values are typed in the private chat only: in a group the button leads there. */
    inPrivate: boolean;
    bot_username: string;
}

const MENU = "st:";
const PAGE_SIZE = 15;

const PRESETS = {
    soft: preset(true, false, false),
    normal: preset(true, true, false),
    strict: preset(true, true, true),
};
type PresetId = keyof typeof PRESETS;

function preset(ru_letters: boolean, ru_vocabulary: boolean, everythingElse: boolean) {
    return {
        ru_letters,
        ru_vocabulary,
        ru_translit: everythingElse,
        ru_preposition: everythingElse,
        restrict_hohol: everythingElse,
    };
}

const PRESET_NAME = { soft: "М'яко", normal: "Помірно", strict: "Суворо" };
const PRESET_TEXT = {
    soft: "Лише російські літери ы, э, ё, ъ. Майже не помиляється, але багато пропускає.",
    normal: "Російські літери та словник російських слів.",
    strict: "Літери, словник, трансліт («kak dela»), прийменники «и», «с», «к» і похідні від «хохол».",
    custom: "Власний набір перевірок: він нижче, у «Тонкому налаштуванні».",
};

const presetOf = (settings: ChatSettings): PresetId | "custom" =>
    (Object.keys(PRESETS) as PresetId[]).find((id) =>
        Object.entries(PRESETS[id]).every(([key, on]) => settings[key as BooleanSettingKey] === on),
    ) ?? "custom";

const UNITS = [
    [86400, "дн."],
    [3600, "год"],
    [60, "хв"],
    [1, "с"],
] as const;

/** A length of time in its two largest units: 5400 is "1 год 30 хв". 0 is forever. */
export function span(seconds: number): string {
    if (!seconds) return "назавжди";
    if (seconds === 86400) return "1 день";
    if (seconds === 604800) return "7 днів";
    let left = seconds;
    const parts: string[] = [];
    for (const [size, name] of UNITS) {
        const amount = Math.floor(left / size);
        left %= size;
        if (amount) parts.push(`${amount} ${name}`);
    }
    return parts.slice(0, 2).join(" ");
}

/** Names a text in callback data. An index would point at another text once the list changes. */
export const textId = (text: string) =>
    createHash("sha1").update(text).digest("base64url").slice(0, 10);

const SAMPLE: Record<string, string> = {
    "%NAME%": "<b>Олена</b>",
    "%REASON%": "спасибо",
    "%REASON_GT%": "спасибо",
    "%REASON_UK%": "дякую",
};
const escapeText = (text: string) =>
    text
        .replace(/&(?!(?:lt|gt|amp|quot|#\d+);)/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;");
const fillSample = (text: string) =>
    text
        .replace(/%(?:NAME|REASON|REASON_GT|REASON_UK)%/g, (name) => SAMPLE[name])
        .replace(/\n/g, "<br>");

/**
 * A warning as the chat sees it. The admin wrote its HTML, and one tag a rich message does not take would break the
 * whole screen: with any such tag the text is shown as it was typed.
 */
export function previewText(text: string): string {
    const open: string[] = [];
    let html = "";
    for (const part of text.split(/(<[^<>]*>)/)) {
        if (!part.startsWith("<") || !part.endsWith(">")) {
            html += fillSample(escapeText(part));
            continue;
        }
        const tag = /^<(\/?)(b|i|u|s|code|tg-spoiler|a)(?: href="((?:https?|tg):[^"]*)")?>$/.exec(
            part,
        );
        const [, closing, name, href] = tag ?? [];
        const isValid = closing
            ? href === undefined && open.pop() === name
            : name !== undefined && (name === "a") === (href !== undefined);
        if (!isValid) return fillSample(Escape.html(text));
        if (!closing) open.push(name);
        html += href === undefined ? part : `<a href="${escapeText(href)}">`;
    }
    return open.length ? fillSample(Escape.html(text)) : html;
}

type Style = "success" | "danger" | "primary";

const button = (text: string, data: string, style?: Style) =>
    `<tg-button type="callback_data"${style ? ` style="${style}"` : ""} data="${Escape.html(MENU + data)}">${Escape.html(text)}</tg-button>`;
const link = (text: string, url: string) =>
    `<tg-button type="url" url="${Escape.html(url)}">${Escape.html(text)}</tg-button>`;
const row = (...buttons: string[]) => `<tg-button-row>${buttons.join("")}</tg-button-row>`;
/** Always sent closed: a screen with it open may not fit the phone. */
const more = (title: string, body: string) =>
    `<details><summary>${title}</summary>${body}</details>`;

/** One button for every chat, by pages. */
function chatRows(
    chats: IAdminGroups,
    page: number,
    chatData: (id: string) => string,
    pageData: (page: number) => string,
) {
    const all = Object.entries(chats);
    const last = Math.max(0, Math.ceil(all.length / PAGE_SIZE) - 1);
    const at = Math.min(Math.max(page || 0, 0), last);
    const rows = all
        .slice(at * PAGE_SIZE, (at + 1) * PAGE_SIZE)
        .map(([id, title]) => row(button(title, chatData(id))));
    if (last > 0)
        rows.push(
            row(
                ...(at > 0 ? [button("‹ Попередні", pageData(at - 1))] : []),
                ...(at < last ? [button("Наступні ›", pageData(at + 1))] : []),
            ),
        );
    return rows.join("");
}

export function chatListScreen(
    chats: IAdminGroups,
    page: number,
    bot_username: string,
    support_username?: string,
) {
    return (
        `<h3>Ваші чати</h3>` +
        (Object.keys(chats).length
            ? `<p>Оберіть, який налаштувати. У самому чаті це швидше: надішліть там /settings, меню побачите лише ви.</p>`
            : `<p>Поки немає чатів, які ви можете налаштувати.</p>`) +
        chatRows(
            chats,
            page,
            (id) => `${id}/act:open`,
            (to) => `go:chats:${to}`,
        ) +
        row(
            link(
                "Додати бота в чат",
                `https://t.me/${bot_username}?startgroup&admin=delete_messages+restrict_members+invite_users`,
            ),
        ) +
        more(
            "Не бачите свій чат?",
            `<p>Бот має бути в ньому адміністратором, а у вас мають бути права «${RIGHT_NAMES.can_delete_messages}» і «${RIGHT_NAMES.can_restrict_members}». Вимкніть анонімність у своїх правах адміна.</p>` +
                (support_username
                    ? `<p>Не допомогло? Пишіть <a href="https://t.me/${support_username}">@${support_username}</a>.</p>`
                    : ""),
        )
    );
}

export type ScreenId =
    | "home"
    | "ru"
    | "warn"
    | "texts"
    | "deltext"
    | "spam"
    | "slow"
    | "skip"
    | "join"
    | "more"
    | "copy"
    | "reset";

/** A screen of one chat. `arg` is what the screen is about: a text, a chat to copy from or a page. */
export function chatScreen(view: IChatView, screen: ScreenId, arg = ""): string {
    const { settings, chat_id, others } = view;

    const go = (text: string, to: string) => button(text, `${chat_id}/go:${to}`);
    const act = (text: string, action: string, style?: Style) =>
        button(text, `${chat_id}/act.${screen}:${action}`, style);
    const set = (text: string, change: IChange, style?: Style) =>
        button(text, `${chat_id}/s.${screen}:${encodeChange(change)}`, style);

    // The label says what is on now. The data says what it becomes, so a press on an old screen never flips the
    // setting the wrong way.
    const toggle = (label: string, key: BooleanSettingKey) =>
        set(
            `${settings[key] ? "✓" : "✗"} ${label}`,
            { [key]: !settings[key] },
            settings[key] ? "success" : undefined,
        );
    // Full width and not in a table, where the iPhone draws buttons half as tall.
    const toggles = (...list: [string, BooleanSettingKey][]) =>
        list.map((item) => row(toggle(...item))).join("");
    // The mark is needed too: some themes draw no background for buttons.
    const pick = (text: string, on: boolean, change: IChange) =>
        set(on ? `✓ ${text}` : text, change, on ? "success" : undefined);
    const back = (to = "home", name = "Головна") => row(go(`‹ ${name}`, to));

    const typed = (text: string, input: InputId) =>
        view.inPrivate
            ? act(text, `type:${input}`)
            : link(
                  `${text} ↗`,
                  `https://t.me/${view.bot_username}?start=${input}_${String(chat_id).slice(1)}`,
              );
    const typedHint = view.inPrivate
        ? ""
        : `<footer>↗ відкриє чат із ботом: там можна ввести своє.</footer>`;
    /** A typed value has no button of its own, so "Інше" shows it. */
    const other = (own: string | false, input: InputId) => typed(own ? `✓ ${own}` : "Інше", input);

    const lacks = (...rights: BotRight[]) => {
        const missing = rights.filter((right) => view.missing.includes(right));
        if (!missing.length) return "";
        const names = missing.map((right) => `«${RIGHT_NAMES[right]}»`).join(", ");
        const effect = screen === "home" ? "Частина функцій не працює." : "Без них це не працює.";
        return (
            `<blockquote>Боту бракує прав: ${names}. ${effect}</blockquote>` +
            row(act("Перевірити права", "recheck"))
        );
    };

    const punishment = (kind: "ru" | "media", title: string) => {
        const type = settings[`${kind}_restrict_type`];
        const time = settings[`${kind}_restrict_time`];
        const times = kind === "ru" ? [300, 3600, 86400] : [60, 3600, 86400];
        const pickType = (text: string, value: typeof type) =>
            pick(text, type === value, { [`${kind}_restrict_type`]: value });
        const pickTime = (text: string, value: number) =>
            pick(text, time === value, { [`${kind}_restrict_time`]: value });
        return (
            `<h4>${title}</h4>` +
            row(pickType("Нічого", "off"), pickType("Мут", "mute"), pickType("Бан", "ban")) +
            (type === "off"
                ? ""
                : row(...times.map((seconds) => pickTime(span(seconds), seconds))) +
                  row(
                      pickTime("Назавжди", 0),
                      other(
                          time !== 0 && !times.includes(time) && span(time),
                          kind === "ru" ? "rutime" : "mediatime",
                      ),
                  ) +
                  typedHint)
        );
    };

    const isBlind = !settings.ru_letters;
    const status = () => {
        if (isBlind) return "⚠️ Усі перевірки вимкнено: бот не помічає російську.";
        // Without removal and warnings the bot does not check messages at all, so it punishes nobody either.
        if (!settings.ru_remove && !settings.reply_send) return "Російську не чіпає.";
        const time = span(settings.ru_restrict_time);
        const actions = [
            settings.ru_remove && "видаляє",
            settings.reply_send && "попереджає",
            { off: "", mute: `мутить (${time})`, ban: `банить (${time})` }[
                settings.ru_restrict_type
            ],
        ].filter(Boolean);
        return `За російську ${actions.join(", ").replace(/, ([^,]*)$/, " і $1")}.`;
    };

    const screens: Record<ScreenId, () => string> = {
        home() {
            const section = (name: string, state: string, to: ScreenId) =>
                row(go(`${name}: ${state} ›`, to));
            const id = presetOf(settings);
            const strictness = id === "custom" ? "свій набір" : PRESET_NAME[id].toLowerCase();
            const spam = [
                settings.cas_check && "CAS",
                settings.stickers && "стікери",
                settings.gif && "гіфки",
            ].filter(Boolean);
            const isSlow = settings.slow_mode && settings.slow_mode_minutes > 0;
            const hasJoinRules =
                settings.join_allow_uk || settings.join_decline_ru || settings.join_allow_other;
            return (
                `<h3>${Escape.html(view.title)}</h3><p>${status()}</p>` +
                lacks("can_delete_messages", "can_restrict_members", "can_invite_users") +
                row(toggle("Видаляти", "ru_remove"), toggle("Попереджати", "reply_send")) +
                section("Російська", isBlind ? "вимкнено" : strictness, "ru") +
                section(
                    "Попередження",
                    !settings.reply_send
                        ? "вимкнено"
                        : settings.reply_remove
                          ? `на ${span(settings.reply_ttl)}`
                          : "не зникають",
                    "warn",
                ) +
                section("Спам і медіа", spam.join(", ") || "вимкнено", "spam") +
                section(
                    "Повільний режим",
                    isSlow ? span(settings.slow_mode_minutes * 60) : "вимкнено",
                    "slow",
                ) +
                section(
                    "Винятки",
                    settings.ignore_roles
                        ? "усі адміни"
                        : settings.ignore_admins
                          ? "модератори"
                          : "адмінів перевіряє",
                    "skip",
                ) +
                section("Запити на вступ", hasJoinRules ? "за мовою" : "вручну", "join") +
                row(go("Копіювати чи скинути ›", "more")) +
                row(view.inPrivate ? button("‹ Чати", "go:chats:0") : act("Закрити", "close"))
            );
        },

        ru() {
            const { ru_threshold: threshold } = settings;
            const isByWords = settings.ru_threshold_type === "number";
            const ownThreshold = isByWords
                ? threshold > 5 && String(threshold)
                : ![15, 30, 50].includes(threshold) && `${threshold}%`;
            const id = presetOf(settings);
            const from = isByWords
                ? `${threshold} ${threshold === 1 ? "слова" : "слів"}`
                : `${threshold}% слів`;
            return (
                `<h3>Російська</h3>` +
                lacks(
                    "can_delete_messages",
                    ...(settings.ru_restrict_type === "off"
                        ? []
                        : (["can_restrict_members"] as const)),
                ) +
                (isBlind
                    ? `<blockquote>${status()} Оберіть суворість, щоб увімкнути.</blockquote>`
                    : "") +
                toggles(["Видаляти повідомлення", "ru_remove"]) +
                `<h4>Суворість</h4>` +
                row(
                    ...(Object.keys(PRESETS) as PresetId[]).map((p) =>
                        pick(PRESET_NAME[p], id === p, PRESETS[p]),
                    ),
                ) +
                (isBlind ? "" : `<p>${PRESET_TEXT[id]}</p>`) +
                `<h4>Реагувати від ${from}</h4>` +
                row(
                    ...[1, 2, 3, 4, 5].map((words) =>
                        pick(String(words), isByWords && threshold === words, {
                            ru_threshold_type: "number",
                            ru_threshold: words,
                        }),
                    ),
                ) +
                row(
                    ...[15, 30, 50].map((percent) =>
                        pick(`${percent}%`, !isByWords && threshold === percent, {
                            ru_threshold_type: "percent",
                            ru_threshold: percent,
                        }),
                    ),
                ) +
                row(
                    ownThreshold
                        ? other(ownThreshold, "threshold")
                        : typed("Інший відсоток", "threshold"),
                ) +
                punishment("ru", "Покарання порушника") +
                more(
                    "Тонке налаштування",
                    toggles(
                        ["Літери ы, э, ё, ъ", "ru_letters"],
                        ["Словник", "ru_vocabulary"],
                        ["Трансліт", "ru_translit"],
                        ["Прийменники «и», «с», «к»", "ru_preposition"],
                        ...(settings.ru_preposition
                            ? ([
                                  [
                                      "Крім тексту з укр. літерами",
                                      "ignore_preposition_if_ua_letters",
                                  ],
                              ] as [string, BooleanSettingKey][])
                            : []),
                        ["Похідні від «хохол»", "restrict_hohol"],
                    ) +
                        `<p>Словник працює разом із літерами, а трансліт разом зі словником: потрібне ввімкнеться саме.</p>`,
                ) +
                row(go("‹ Головна", "home"), go("Винятки ›", "skip"))
            );
        },

        warn() {
            const times = [15, 30, 60, 300];
            const { reply_remove, reply_ttl, reply_msg } = settings;
            const options = () =>
                `<blockquote>${previewText(reply_msg[0] ?? "")}</blockquote>` +
                row(go(`Тексти: ${reply_msg.length} з ${settings.reply_max_amount} ›`, "texts")) +
                toggles(["Кнопки «Бан» і «Видалити»", "moderation_buttons"]) +
                `<h4>Прибирати попередження через</h4>` +
                row(
                    ...times.map((seconds) =>
                        pick(span(seconds), reply_remove && reply_ttl === seconds, {
                            reply_remove: true,
                            reply_ttl: seconds,
                        }),
                    ),
                ) +
                row(
                    pick("Не прибирати", !reply_remove, { reply_remove: false }),
                    other(reply_remove && !times.includes(reply_ttl) && span(reply_ttl), "ttl"),
                ) +
                typedHint;
            return (
                `<h3>Попередження</h3>` +
                toggles(["Відповідати порушнику", "reply_send"]) +
                (settings.reply_send
                    ? options()
                    : `<p>${settings.ru_remove ? "Бот видаляє мовчки: автор не дізнається причину." : "Бот не попереджає про російську."}</p>`) +
                back()
            );
        },

        texts() {
            const { reply_msg: texts, reply_max_amount, reply_max_length } = settings;
            const isDeletable = texts.length > 1;
            return (
                `<h3>Тексти попереджень</h3><p>${isDeletable ? "Щоразу бот бере випадковий." : "Додайте ще, і бот братиме випадковий."} Найбільше текстів: ${reply_max_amount}, символів у кожному: ${reply_max_length}. Можна з HTML.</p>` +
                texts
                    .map(
                        (text) =>
                            `<blockquote>${previewText(text)}</blockquote>` +
                            (isDeletable ? row(go("Видалити", `deltext:${textId(text)}`)) : ""),
                    )
                    .join("") +
                (texts.length < reply_max_amount ? row(typed("Додати текст", "text")) : "") +
                more(
                    "Що можна підставити",
                    `<table><tr><td><code>%NAME%</code></td><td>ім'я порушника</td></tr><tr><td><code>%REASON%</code></td><td>знайдені слова</td></tr><tr><td><code>%REASON_UK%</code></td><td>ті самі слова українською</td></tr><tr><td><code>%REASON_GT%</code></td><td>слова з посиланням на переклад</td></tr></table>`,
                ) +
                back("warn", "Попередження")
            );
        },

        deltext() {
            const text = settings.reply_msg.find((item) => textId(item) === arg);
            if (text === undefined || settings.reply_msg.length < 2)
                return `<h3>Цього тексту вже немає</h3>` + back("texts", "Тексти");
            return (
                `<h3>Видалити текст?</h3><blockquote>${previewText(text)}</blockquote>` +
                row(act("Видалити", `deltext:${arg}`, "danger"), go("Скасувати", "texts"))
            );
        },

        spam() {
            const { stickers, gif } = settings;
            const what = stickers && gif ? "стікер чи гіфку" : stickers ? "стікер" : "гіфку";
            return (
                `<h3>Спам і медіа</h3>` +
                lacks("can_delete_messages", "can_restrict_members") +
                toggles(
                    ["Банити спамерів (CAS)", "cas_check"],
                    ["Видаляти ворожі стікери", "stickers"],
                    ["Видаляти ворожі гіфки", "gif"],
                ) +
                (stickers || gif ? punishment("media", `Покарання за ${what}`) : "") +
                more(
                    "Що це?",
                    `<p><b>CAS</b> (Combot Anti-Spam): спільна база спамерів.</p><p><b>Ворожі стікери й гіфки</b>: українофобні та рейдерські зі списку Хухи.</p>`,
                ) +
                back()
            );
        },

        slow() {
            const rows = [
                [1, 5, 15],
                [60, 360, 1440, 10080],
            ];
            const minutes = settings.slow_mode ? settings.slow_mode_minutes : 0;
            const pickDelay = (value: number) =>
                pick(span(value * 60), minutes === value, {
                    slow_mode: true,
                    slow_mode_minutes: value,
                });
            return (
                `<h3>Повільний режим</h3>` +
                lacks("can_delete_messages") +
                `<p>Одне повідомлення від учасника за:</p>` +
                row(pick("Вимк.", !minutes, { slow_mode: false }), ...rows[0].map(pickDelay)) +
                row(...rows[1].map(pickDelay)) +
                row(
                    other(
                        minutes > 0 && !rows.flat().includes(minutes) && span(minutes * 60),
                        "slow",
                    ),
                ) +
                typedHint +
                (minutes
                    ? toggles(["Писати учаснику про обмеження", "slow_mode_notification"])
                    : "") +
                `<footer>Адміністраторів не стосується. Вимкнення чи зміна часу знімає чинні обмеження.</footer>` +
                back()
            );
        },

        skip() {
            const who = settings.ignore_roles ? "all" : settings.ignore_admins ? "mods" : "none";
            const explained = {
                mods: "Модери: адміни, які можуть видаляти й банити.",
                all: "Усі адміни, навіть без прав, лише з посадою.",
                none: "Бот перевіряє всіх, адмінів теж.",
            }[who];
            return (
                `<h3>Винятки</h3><h4>Не чіпати адміністраторів</h4>` +
                row(
                    pick("Модери", who === "mods", { ignore_admins: true, ignore_roles: false }),
                    pick("Усі", who === "all", { ignore_admins: true, ignore_roles: true }),
                    pick("Жодних", who === "none", { ignore_admins: false, ignore_roles: false }),
                ) +
                `<p>${explained} Прив'язаний канал бот не чіпає ніколи.</p>` +
                `<h4>Не перевіряти на російську</h4>` +
                toggles(
                    ["Переслані повідомлення", "ignore_forward"],
                    [`Текст у лапках «» і ""`, "ignore_quoted"],
                ) +
                more(
                    "Якщо є літери певної мови",
                    `<p>Одна така літера, і бот пропускає все повідомлення. Обережно з українськими: російський текст з однією «і» теж пройде.</p>` +
                        toggles(
                            ["Українські (є, і, ї, ґ)", "ignore_ua_letters"],
                            ["Білоруська (ў)", "ignore_bel_letters"],
                            ["Польські (ą, ę, ł, ż…)", "ignore_pol_letters"],
                            ["Чеські (č, ě, ř, ů…)", "ignore_cze_letters"],
                        ),
                ) +
                row(go("‹ Головна", "home"), go("Російська ›", "ru"))
            );
        },

        join: () =>
            `<h3>Запити на вступ</h3>` +
            lacks("can_invite_users") +
            `<p>Бот дивиться на мову Telegram у того, хто подав запит за посиланням. Решту запитів розглядаєте ви.</p>` +
            toggles(
                ["Приймати з українською", "join_allow_uk"],
                ["Відхиляти з російською", "join_decline_ru"],
                ["Приймати з іншими мовами", "join_allow_other"],
            ) +
            back(),

        more: () =>
            `<h3>Копіювати / скинути</h3><h4>Скопіювати з іншого чату</h4>` +
            (Object.keys(others).length
                ? `<p>Далі бот перепитає.</p>` +
                  chatRows(
                      others,
                      Number(arg),
                      (id) => `${chat_id}/go:copy:${id}`,
                      (page) => `${chat_id}/go:more:${page}`,
                  )
                : `<p>Інших чатів, які ви можете налаштувати, немає.</p>`) +
            `<h4>Почати спочатку</h4>` +
            row(go("Скинути все", "reset")) +
            back(),

        copy() {
            const source = others[Number(arg)];
            if (source === undefined)
                return `<h3>Цей чат вам більше недоступний</h3>` + back("more", "Назад");
            return (
                `<h3>Скопіювати налаштування?</h3><p><b>${Escape.html(source)}</b> → <b>${Escape.html(view.title)}</b></p><p>Усі поточні налаштування чату буде замінено разом із текстами попереджень.</p>` +
                row(act("Скопіювати", `copy:${arg}`, "primary"), go("Скасувати", "more"))
            );
        },

        reset: () =>
            `<h3>Скинути все?</h3><p>Чат «${Escape.html(view.title)}» повернеться до початкових налаштувань. Свої тексти попереджень зникнуть.</p>` +
            row(act("Скинути", "reset", "danger"), go("Скасувати", "more")),
    };
    return screens[screen]();
}

const SCREEN_IDS: ReadonlySet<string> = new Set<ScreenId>([
    "home",
    "ru",
    "warn",
    "texts",
    "deltext",
    "spam",
    "slow",
    "skip",
    "join",
    "more",
    "copy",
    "reset",
]);
export const isScreenId = (text: string): text is ScreenId => SCREEN_IDS.has(text);
