import Escape from "../../core/escape";

export const UNNAMED_ADMIN = "Адмін";
export const SOMETHING_WRONG = "Щось пішло не так";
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
export const noChatsHelp = (support_username?: string) =>
    "Якщо ви додали бота в чат, впевніться, що він має права адміністратора, а у вас є права на видалення повідомлень, обмеження учасників та вимкнена анонімність." +
    (support_username ? `\n\nЯкщо не працює, звертайтеся до @${support_username}` : "");

/** What the "?" buttons explain. */
export const help = {
    replySend: "Бот буде відповідати на повідомлення з російською вказуючи до 5 виявлених слів",
    replyRemove: "Бот буде видаляти свої повідомлення з попередженням про російську.",
    moderationButtons: 'Додавання кнопок "Бан" та "Видалити" під попередженнями.',
    replyTemplates:
        "Попередження обираються випадково.\n\nШаблони:\n%REASON%: виявлені рос слова\n%REASON_GT%: reason, як посилання на переклад\n%REASON_UK%: виявлені слова українською\n%NAME%: ім'я порушника",
    cas: "Система CAS (Combot Anti Spam) автоматично блокує користувачів, які були помічені в інших чатах як спамери або порушники правил. Якщо ця опція увімкнена, бот буде перевіряти кожного учасника на наявність у базі CAS і блокувати їх у разі виявлення порушень.",
    copy: "Ця функція дозволяє застосувати налаштування з іншого вашого чату.",
    ignoreAdmins:
        "Ігнорування адміністраторів з правом на видалення повідомлень та бан учасників.\nПовідомлення від прив'язаного каналу будуть проігноровані в будь-якому випадку.",
    ignoreRoles: "Ігнорування всіх адміністраторів (ролей) з будь-якими правами.",
    joinRequests:
        "Бот буде схвалювати / відхиляти запити на вступ у ваш чат за посиланням залежно від мови застосунку телеграм у користувача.",
    stickers: "Видалення українофобних та рейдерських стікерпаків зі списку Хухи.",
    gifs: "Видалення українофобних та рейдерських гіфок зі списку Хухи.",
    threshold: "Поріг кількості / відсотку російських слів в повідомленні для реагування бота.",
    prepositions: 'Бот буде реагувати на російські прийменники: "и", "с" та "к".',
    hohol: 'Бот буде реагувати на похідні від слова "хохол".',
    translit:
        'Бот буде перекладати translit назад в кирилицю та перевіряти його на російську.\nПрацює лише з увімкненою перевіркою по словнику.\n\nПриклад: "kak dela" - "как дела"',
    translitNeedsVocabulary: "Функція працює лише в режимі перевірки по словнику.",
    letters: "Бот видалить повідомлення лише за наявності в ньому російських літер.",
    vocabulary:
        "На додачу до попередніх фільтрів, бот буде перевіряти кожне слово на наявність в російському словнику.",
    ignoreQuoted: 'Бот буде ігнорувати текст в лапках (""/«»).',
    ignoreUaLetters:
        "Якщо в повідомленні є хоча б одна українська літера, воно буде проігноровано.",
    ignoreBelLetters: 'Якщо в повідомленні є хоча б одна літера "Ў", воно буде проігноровано.',
    ignorePolLetters:
        'Якщо в повідомленні є хоча б одна з літер: "ą, ć, ę, ł, ń, ó, ś, ź, ż", воно буде проігноровано.',
    ignoreCzeLetters:
        'Якщо в повідомленні є хоча б одна з літер: "á, č, ď, é, ě, í, ň, ó, ř, š, ť, ú, ů, ý, ž", воно буде проігноровано.',
    ignoreForward: "Ігнорування пересланих повідомлень. Діє як на діалоги, так і на канали.",
    ignorePrepositionIfUaLetters:
        'Якщо у повідомленні є російські прийменники: "и / с / к" та українські літери, воно буде проігноровано.',
};

// Every question ends with "id: <chat>": the answer is a reply to it, and the chat is read from there.
const punishmentTime = (chat_id: bigint) =>
    `Надішліть бажаний термін покарання в секундах.\nЯкщо термін покарання менше 30с або більше року, тоді воно [буде вічним](https://core.telegram.org/bots/api#restrictchatmember).\nid: ${chat_id}`;

export const question = {
    punishmentTime,
    reply: (max_length: number, max_amount: number, chat_id: bigint) => `Надішліть нову відповідь.
          Максимальна довжина: ${max_length}.
          Максимальна кількість: ${max_amount}
          \nid: ${chat_id}`,
    ttl: (chat_id: bigint) =>
        `Надішліть бажану затримку видалення в секундах. Мінімум: 5, максимум: 1800 (30хв)\nid: ${chat_id}`,
    threshold: (chat_id: bigint) => `Надішліть бажаний відсоток.\nid: ${chat_id}`,
    slowMode: (chat_id: bigint) =>
        `Надішліть бажану затримку в хвилинах.\nОдин учасник може надсилати лише 1 повідомлення за цей час. Максимальна затримка - тиждень.\nОбмеження не діє на адміністраторів.\n\nПісля зміни затримки всі діючі обмеження будуть зняті!\n\nid: ${chat_id}`,
};

export const SETTINGS_TITLE = "🇺🇦 Налаштування чатів.";
export const settingsInPrivate = (bot_username: string | undefined) =>
    `Налаштування доступні в [діалозі з ботом.](tg://resolve?domain=${bot_username})`;
export const ruRemoveState = (on: boolean) =>
    `${on ? "Увімкнено" : "Вимкнено"} видалення російської.`;

/** What an admin reads after answering a question. */
export const answered = {
    replyTooLong: (length: number, max: number) =>
        `Довжина відповіді ${length}. Максимальна довжина ${max}`,
    replyLimit: (max: number) =>
        `Досягнуто максимальної кількості відповідей ${max}. Видаліть одну з наявних.`,
    replyAdded: (preview: string) => `Додано відповідь: ${preview}.`,
    replyBadHtml: (reason: string) =>
        `Відповідь не збережено: Telegram не приймає її HTML-розмітку. Перевірте, чи всі теги підтримуються та закриті, а знак "<" поза тегами записано як &lt;\n\n${reason}`,
    ttl: (seconds: number) =>
        `Встановлено затримку \\${seconds}с\\.\n||Меню не оновлюється автоматично, щоб зробити це вручну, натисніть на кнопку з затримкою\\.||`,
    threshold: (percent: number) =>
        `Встановлено поріг \\${percent}%\\.\n||Меню не оновлюється автоматично, щоб зробити це вручну, натисніть на кнопку з відсотком\\.||`,
    punishmentTime: (seconds: number) => `Встановлено час покарання ${seconds}с.`,
    slowMode: (duration: string) => `Встановлено час затримки ${duration}.`,
    slowModeOff: "Затримка 0: повільний режим вимкнено.",
};

/** What the chat owner is told, as HTML. */
export const ownerNotice = {
    changed: (
        admin_id: number,
        admin_name: string,
        chat_name: string,
        key: string,
        value: unknown,
    ) => `
<a href="tg://user?id=${admin_id}">${Escape.html(admin_name)}</a> змінив налаштування чату ${Escape.html(chat_name)}
${key}: ${Escape.html(String(value))}
`,
    copied: (chat: string, admin_name: string, source: string) =>
        `${Escape.html(chat)}\n${Escape.html(admin_name)} встановив налаштування з чату ${Escape.html(source)}`,
    reset: (chat: string, admin_name: string) =>
        `${Escape.html(chat)}\n${Escape.html(admin_name)} скинув налаштування чату.`,
};
