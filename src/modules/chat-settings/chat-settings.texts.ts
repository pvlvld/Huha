import Escape from "../../core/escape";

export const UNNAMED_ADMIN = "Адмін";
export const NOT_ADMIN_ANYMORE = "Схоже, що ти вже не адмін в цій групі :(";
export const NO_SETTINGS_RIGHTS =
    "Налаштування доступні лише власнику чату та адмінам, які мають права видаляти повідомлення та обмежувати учасників.";
export const BOT_MUST_BE_ADMIN =
    "Бот має бути адміністратором.\nДля роботи всіх функцій потрібні права на видалення повідомлень, обмеження та додавання учасників.";
export const BOT_LACKS_RIGHT = {
    can_delete_messages: "Боту потрібні права на видалення повідомлень.",
    can_restrict_members: "Боту потрібні права на обмеження учасників.",
    can_invite_users: "Боту потрібні права на запрошення учасників.",
};
/** As Telegram calls them in the rights of an admin. */
export const RIGHT_NAMES = {
    can_delete_messages: "Видалення повідомлень",
    can_restrict_members: "Блокування користувачів",
    can_invite_users: "Запрошення користувачів",
};
export type BotRight = keyof typeof RIGHT_NAMES;

/** What a pressed button answers. */
export const toast = {
    saved: "Збережено",
    muted: (time: string) => `Мут на ${time}`,
    notSaved: "Не вдалося зберегти. Спробуйте ще раз трохи згодом.",
    textDeleted: "Текст видалено",
    textIsGone: "Цього тексту вже немає.",
    copied: "Скопійовано",
    reset: "Скинуто",
    rightsMissing: "Прав ще бракує.",
    rightsFine: "Усе гаразд",
};

// Every question ends with "id: <chat>": the answer is a reply to it, and the chat is read from there.
const punishmentTime = (chat_id: number) =>
    `Надішліть бажаний термін покарання в секундах.\nЯкщо термін покарання менше 30с або більше року, тоді воно <a href="https://core.telegram.org/bots/api#restrictchatmember">буде вічним</a>.\nid: ${chat_id}`;

export const question = {
    punishmentTime,
    reply: (max_length: number, max_amount: number, chat_id: number) => `Надішліть нову відповідь.
          Максимальна довжина: ${max_length}.
          Максимальна кількість: ${max_amount}
          \nid: ${chat_id}`,
    ttl: (chat_id: number) =>
        `Надішліть бажану затримку видалення в секундах. Мінімум: 5, максимум: 1800 (30хв)\nid: ${chat_id}`,
    threshold: (chat_id: number) => `Надішліть бажаний відсоток.\nid: ${chat_id}`,
    slowMode: (chat_id: number) =>
        `Надішліть бажану затримку в хвилинах.\nОдин учасник може надсилати лише 1 повідомлення за цей час. Максимальна затримка - тиждень.\nОбмеження не діє на адміністраторів.\n\nПісля зміни затримки всі діючі обмеження будуть зняті!\n\nid: ${chat_id}`,
};

export const SETTINGS_IN_PRIVATE = "Налаштування доступні в діалозі з ботом.";
export const ruRemoveState = (on: boolean) =>
    `${on ? "Увімкнено" : "Вимкнено"} видалення російської.`;

/** What an admin reads after answering a question. */
export const answered = {
    notNumber: "Потрібне ціле число, наприклад 60. Нічого не збережено.",
    notText: "Потрібен текст. Нічого не збережено.",
    oldQuestion: "Це відповідь на старе питання, тож нічого не збережено.",
    askAgain: "Ввести ще раз",
    replyTooLong: (length: number, max: number) =>
        `Довжина відповіді ${length}. Максимальна довжина ${max}`,
    replyLimit: (max: number) =>
        `Досягнуто максимальної кількості відповідей ${max}. Видаліть одну з наявних.`,
    replyAdded: (preview: string) => `Додано відповідь: ${preview}.`,
    replyBadHtml: (reason: string) =>
        `Відповідь не збережено: Telegram не приймає її HTML-розмітку. Перевірте, чи всі теги підтримуються та закриті, а знак "<" поза тегами записано як &lt;\n\n${reason}`,
    saved: (value: string) => `✓ Збережено: ${value}.`,
    slowModeOff: "повільний режим вимкнено",
};

/** What the chat owner is told, as HTML. */
export const ownerNotice = {
    changed: (
        admin_id: number,
        admin_name: string,
        chat_name: string,
        changes: [key: string, value: unknown][],
    ) => `
<a href="tg://user?id=${admin_id}">${Escape.html(admin_name)}</a> змінив налаштування чату ${Escape.html(chat_name)}
${changes.map(([key, value]) => `${key}: ${Escape.html(String(value))}`).join("\n")}
`,
    copied: (chat: string, admin_name: string, source: string) =>
        `${Escape.html(chat)}\n${Escape.html(admin_name)} встановив налаштування з чату ${Escape.html(source)}`,
    reset: (chat: string, admin_name: string) =>
        `${Escape.html(chat)}\n${Escape.html(admin_name)} скинув налаштування чату.`,
};
