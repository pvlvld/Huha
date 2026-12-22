import { expect, test } from "bun:test";
import { buttons, storedSettings, telegram } from "../../support/bot";
import { ownerInMenu, pressRaw } from "./menuHelpers";

const FILTER = ["російська", "Налаштування фільтру"];

/**
 * For a message older than 48 hours Telegram sends only its id and chat with a button press. The bot finds the chat
 * id in the message text, so it cannot know which chat the button belongs to.
 */
test.each([
    { path: ["російська"], button: "Видаляти" },
    { path: FILTER, button: "Прийменники" },
    { path: [...FILTER, "Режим фільтру"], button: "Літери" },
    { path: [...FILTER, "Поріг"], button: "3" },
    { path: [...FILTER, "Виключення"], button: "Переслане" },
    { path: ["російська", "Покарання"], button: "Бан" },
    { path: ["російська", "Покарання", "Термін покарання"], button: "Змінити" },
    { path: ["Попередження"], button: "Надсилати" },
    { path: ["Попередження", "Повідомлення"], button: "➕" },
    { path: ["Попередження", "Затримка видалення"], button: "Змінити" },
    { path: ["CAS / Спам"], button: "CAS:" },
    { path: ["Медіа"], button: "Гіфки" },
    { path: ["Медіа", "Покарання"], button: "Бан" },
    { path: ["Медіа", "Покарання", "Термін покарання"], button: "Змінити" },
    { path: ["Запити на вступ"], button: "Приймати інші" },
    { path: ["Ігнорування"], button: "Ролі" },
    { path: ["Повільний режим"], button: "Повільний режим" },
    { path: ["Копіювати налаштування"], button: "Book club" },
    { path: [], button: "Скинути налаштування" },
])(
    "$button in $path: an old message changes nothing and the user is told",
    async ({ path, button }) => {
        const { owner, group, menu } = await ownerInMenu(path, { slow_mode_minutes: 7 });
        const current = telegram.message(owner.id, menu.message_id)!;
        const pressed = current
            .reply_markup!.inline_keyboard.flat()
            .find((b) => b.text.startsWith(button))!;
        const inaccessible = {
            message_id: menu.message_id,
            chat: menu.chat,
            date: 0,
        } as typeof menu;

        await pressRaw(inaccessible, (pressed as { callback_data: string }).callback_data, owner);

        expect(await storedSettings(group)).toEqual({ slow_mode_minutes: 7 });
        const shown = [
            ...buttons(menu).flat(),
            ...telegram.payloads("sendMessage").map((sent) => sent.text),
        ];
        expect(shown).toContain("Щось пішло не так");
    },
);
