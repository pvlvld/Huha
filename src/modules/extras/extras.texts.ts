export const UKRAINIAN_TELEGRAM = "Українізувати тг -> t.me/setlanguage/uk";

export const triedToSay = (authorLink: string, textHtml: string) =>
    `${authorLink} намагався сказати:\n"${textHtml}"`;

const RESTART_HINT =
    "Щоб мова оновилась на серверах телеграму, потрібно перезапустити застосунок після її зміни.";

export const interfaceLanguage = (name: string, code: string | undefined) =>
    `Мова інтерфейсу ${name} - ${code ?? "Невідома."}\n${RESTART_HINT}`;
