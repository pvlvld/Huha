import moment from "moment";
import Escape from "../../core/escape";

moment.locale("uk");

export const ADV_LINK = `<a href="https://t.me/DecolonizationUkraine/23911">деколонізація</a>`;

export const fakeUsernameText = (userLink: string) =>
    `Повідомлення ${userLink} було видалено через використання фейкового посилання з юзернеймом.`;

export const slowModeText = (minutes: number) =>
    `⏳ Будь ласка, зачекайте перед надсиланням наступного повідомлення.\n\nВ чаті діє затримка в ${moment
        .duration(minutes, "minutes")
        .humanize()}.`;

export const casBannedText = (userId: number, firstName: string) =>
    `Користувач <a href="tg://user?id=${userId}">${Escape.html(
        firstName,
    )}</a> був заблокований через систему <a href="${`https://t.me/combot/cas?startapp=${userId}`}">CAS</a>.`;

export const BAN_USAGE = `Не вдалося розпізнати ID.\nКоманда повинна мати формат: !ban 123456..\nОтримати ID можна через бота:\n@chatIDrobot`;
export const BAN_FAILED = `Не вдалося заблокувати вказаний ID.\nОтримати ID можна через бота:\n@chatIDrobot`;
// Sent as Markdown, where a bare "_" must be escaped.
export const MUTE_USAGE = `Не вдалося розпізнати ID.\nКоманда повинна мати формат: !mute 123456..\nОтримати ID можна через бота:\n@Get\\_Channel\\_User\\_Telegram\\_ID\\_Bot`;

export const MODERATORS_ONLY = "Лише для адміністраторів з правом видалення повідомлень та бану.";
export const NO_METADATA = "Не вдалось знайти дані повідомлення.";
export const NO_DELETE_RIGHTS = "У бота немає прав на видалення.";
export const DELETE_FAILED = "Щось пішло не так. Не вдалось видалити.";
export const DELETED = "Повідомлення видалено.";
export const CANNOT_BAN_ADMIN = "Не можна забанити адміністратора чату.";
export const CANNOT_BAN_OWNER = "Не можна забанити власника чату.";
export const NO_BAN_RIGHTS = "У бота немає прав на бан.";
export const BAN_BUTTON_FAILED = "Щось пішло не так. Не вдалось забанити.";

export const ownerBanReportText = (chatTitle: string, adminName: string, target: string) =>
    `Чат: "${Escape.html(chatTitle)}"\nАдміністратор ${Escape.html(
        adminName,
    )} видав бан за російську ${target}.`;
