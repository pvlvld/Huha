export const GREETING = "Слава Україні!";

export const settingsHint = (botUsername: string | undefined) =>
    `За замовчуванням адміністратори чату ігноруються, змінити це та інші налаштування можна в [діалозі з ботом.](tg://resolve?domain=${botUsername})`;

export const NEEDS_ADMIN_RIGHTS =
    "Щоб мати змогу видаляти російську та захистити чат у випадку рейду росіян, боту потрібні права адміністратора.";

export const NEEDS_DELETE_RIGHT = "Боту потрібні права на видалення повідомлень.";
