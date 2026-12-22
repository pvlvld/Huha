import { describe, expect, test } from "bun:test";
import { clickButton, telegram } from "../../support/bot";
import { BACK, clickHelp, ownerInMenu } from "./menuHelpers";

// Telegram keeps a button spinning until the press is answered, and takes only the first answer.
describe("every button press is answered once", () => {
    const TEXTS = ["Попередження", "Повідомлення"];
    const presses: [string, string[], string][] = [
        ["a submenu", ["Попередження"], "Повідомлення"],
        ["a switch", ["Попередження"], "Надсилати"],
        ["back", TEXTS, BACK],
        ["adding a text", TEXTS, "➕"],
        ["deleting a text", TEXTS, "🗑"],
    ];

    test.each(presses)("%s", async (_name, path, button) => {
        const { owner, menu } = await ownerInMenu(path, { reply_msg: ["Перша", "Друга"] });

        await clickButton(menu, button, owner);

        expect(telegram.calls("answerCallbackQuery")).toHaveLength(1);
    });

    test("a pop-up is not replaced by an empty answer", async () => {
        const { owner, menu } = await ownerInMenu(["Попередження"], { gif: false });

        await clickHelp(menu, "Надсилати", owner);

        expect(telegram.payloads("answerCallbackQuery")).toEqual([
            expect.objectContaining({ show_alert: true }),
        ]);
    });
});
