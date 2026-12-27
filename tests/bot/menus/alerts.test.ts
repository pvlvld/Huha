import { describe, expect, test } from "bun:test";
import type { Message } from "@grammyjs/types";
import {
    administrator,
    buttons,
    clickButton,
    createUser,
    storedSettings,
    telegram,
} from "../../support/bot";
import { bot } from "../../support/bot";
import { updateChatSettingsParam } from "../../../src/modules/chat-settings";
import { alerts, clickHelp, label, openMenu, ownerInMenu, pressRaw } from "./menuHelpers";

describe("warnings", () => {
    test("switching them off hides their options and resets how they are deleted", async () => {
        const { owner, group, menu } = await ownerInMenu(["Попередження"], {
            reply_remove: false,
            reply_ttl: 600,
        });

        await clickButton(menu, "Надсилати", owner);

        expect(buttons(menu)).toEqual([["Надсилати 🔴", "?"], ["🔙 Назад"]]);
        const stored = await storedSettings(group);
        expect(stored).toMatchObject({ reply_send: false });
        expect(stored).not.toHaveProperty("reply_remove");
        expect(stored).not.toHaveProperty("reply_ttl");
    });

    test("switching them on brings the options back", async () => {
        const { owner, group, menu } = await ownerInMenu(["Попередження"], { reply_send: false });

        await clickButton(menu, "Надсилати", owner);

        expect(buttons(menu)).toEqual([
            ["Надсилати 🟢", "?"],
            ["Видаляти 🟢", "?"],
            ["Кнопки модерації 🟢", "?"],
            ["Повідомлення"],
            ["Затримка видалення"],
            ["🔙 Назад"],
        ]);
        expect(await storedSettings(group)).not.toHaveProperty("reply_send");
    });

    test("the delay is offered only while warnings are deleted, and starts from the default again", async () => {
        const { owner, group, menu } = await ownerInMenu(["Попередження"], { reply_ttl: 600 });

        await clickButton(menu, "Видаляти", owner);
        expect(label(menu, "Затримка видалення")).toBeUndefined();
        expect(await storedSettings(group)).toMatchObject({ reply_remove: false });

        await clickButton(menu, "Видаляти", owner);
        await clickButton(menu, "Затримка видалення", owner);
        expect(buttons(menu)[0]).toEqual(["Затримка: 30 секунд"]);
    });

    test("the options are explained", async () => {
        const { owner, menu } = await ownerInMenu(["Попередження"], { gif: false });

        await clickHelp(menu, "Надсилати", owner);
        await clickHelp(menu, "Видаляти", owner);

        expect(alerts()).toEqual([
            expect.stringContaining("відповідати на повідомлення"),
            expect.stringContaining("видаляти свої повідомлення"),
        ]);
    });
});

describe("texts of warnings", () => {
    const PATH = ["Попередження", "Повідомлення"];

    test("the only text can be viewed with its formatting but not deleted", async () => {
        const { owner, menu } = await ownerInMenu(PATH, { reply_msg: ["<b>Українською!</b>"] });
        expect(buttons(menu)).toEqual([["<b>Українською!</b>"], ["➕"], ["?"], ["🔙 Назад"]]);

        await clickButton(menu, "<b>", owner);

        expect(label(menu, "🗑")).toBeUndefined();
        expect(telegram.payloads("sendMessage")).toEqual([
            { chat_id: owner.id, text: "<b>Українською!</b>", parse_mode: "HTML" },
        ]);
        // Without an answer the button keeps spinning.
        expect(telegram.calls("answerCallbackQuery")).toHaveLength(1);
    });

    test("the templates for texts are explained", async () => {
        const { owner, menu } = await ownerInMenu(PATH, { reply_msg: ["Українською!"] });

        await clickButton(menu, "?", owner);

        expect(alerts()).toEqual([expect.stringContaining("%REASON_GT%")]);
        expect(alerts()[0]).toContain("%NAME%");
        expect(alerts()[0]).not.toContain("%USERNAME%");
    });

    test("with several texts, each one is shown by its own button", async () => {
        const { owner, menu } = await ownerInMenu(PATH, {
            reply_msg: ["Перша", "<b>Друга</b>", "Третя"],
        });
        expect(buttons(menu).slice(0, 5)).toEqual([
            ["Перша", "🗑"],
            ["<b>Друга</b>", "🗑"],
            ["Третя", "🗑"],
            ["➕"],
            ["?"],
        ]);

        await clickButton(menu, "<b>Друга</b>", owner);

        expect(telegram.payloads("sendMessage")).toEqual([
            { chat_id: owner.id, text: "<b>Друга</b>", parse_mode: "HTML" },
        ]);
        // Without an answer the button keeps spinning.
        expect(telegram.calls("answerCallbackQuery")).toHaveLength(1);
    });

    test("a text in row ten or later is shown as it is", async () => {
        const texts = Array.from({ length: 12 }, (_, i) => `Текст ${i + 1}`);
        const { owner, menu } = await ownerInMenu(PATH, { reply_msg: texts, reply_max_amount: 12 });

        await clickButton(menu, "Текст 11", owner);

        expect(telegram.payloads("sendMessage")).toEqual([
            { chat_id: owner.id, text: "Текст 11", parse_mode: "HTML" },
        ]);
    });

    test("the bin deletes the text next to it, until one is left", async () => {
        const { owner, group, menu } = await ownerInMenu(PATH, {
            reply_msg: ["Перша", "Друга", "Третя"],
        });
        const bin = async (row: number) => {
            const current = telegram.message(owner.id, menu.message_id)!;
            const button = current.reply_markup!.inline_keyboard[row][1] as {
                callback_data: string;
            };
            await pressRaw(current, button.callback_data, owner);
        };

        await bin(1);
        expect(await storedSettings(group)).toMatchObject({ reply_msg: ["Перша", "Третя"] });

        await bin(0);
        expect(await storedSettings(group)).toMatchObject({ reply_msg: ["Третя"] });
        expect(buttons(menu)[0]).toEqual(["Третя"]);
    });

    test("at the maximum count the texts can still be deleted, but none added", async () => {
        const { menu } = await ownerInMenu(PATH, {
            reply_msg: ["1", "2", "3"],
            reply_max_amount: 3,
        });

        expect(buttons(menu)).toEqual([["1", "🗑"], ["2", "🗑"], ["3", "🗑"], ["?"], ["🔙 Назад"]]);
    });

    /** The data of the bin in `row`, as the menu showed it before anything else happened. */
    const binData = (menu: Message, row: number): string =>
        (
            telegram.message(menu.chat.id, menu.message_id)!.reply_markup!.inline_keyboard[
                row
            ][1] as { callback_data: string }
        ).callback_data;

    test("the bin deletes the text the user saw, even if the list changed meanwhile", async () => {
        const { owner, group, menu } = await ownerInMenu(PATH, {
            reply_msg: ["Перша", "Друга", "Третя"],
        });
        const seen = structuredClone(telegram.message(owner.id, menu.message_id)!);
        const data = binData(menu, 0);
        await updateChatSettingsParam(bot.api, BigInt(group.id), {
            reply_msg: ["Нова", "Перша", "Третя"],
        });

        await pressRaw(seen, data, owner);

        expect(await storedSettings(group)).toMatchObject({ reply_msg: ["Нова", "Третя"] });
    });

    test("the bin of a text that is already gone deletes nothing", async () => {
        const { owner, group, menu } = await ownerInMenu(PATH, {
            reply_msg: ["Перша", "Друга", "Третя"],
        });
        const seen = structuredClone(telegram.message(owner.id, menu.message_id)!);
        const data = binData(menu, 1);
        await updateChatSettingsParam(bot.api, BigInt(group.id), {
            reply_msg: ["Перша", "Третя", "Нова"],
        });

        await pressRaw(seen, data, owner);

        expect(await storedSettings(group)).toMatchObject({
            reply_msg: ["Перша", "Третя", "Нова"],
        });
    });

    test("a text added while another is deleted is kept", async () => {
        const { owner, group, menu } = await ownerInMenu(PATH, { reply_msg: ["Перша", "Друга"] });
        const current = telegram.message(owner.id, menu.message_id)!;

        // The other change lands after the press was accepted, while the bot is still busy with it.
        let added = false;
        bot.api.config.use(async (prev, method, payload, signal) => {
            if (method === "getChat" && !added) {
                added = true;
                await updateChatSettingsParam(bot.api, BigInt(group.id), ({ reply_msg }) => ({
                    reply_msg: [...reply_msg, "Нова"],
                }));
            }
            return prev(method, payload, signal);
        });
        await pressRaw(current, binData(menu, 0), owner);

        expect(added).toBe(true);
        expect(await storedSettings(group)).toMatchObject({ reply_msg: ["Друга", "Нова"] });
    });

    test("the owner is told when an admin deletes a text", async () => {
        const admin = createUser();
        const { owner, group } = await ownerInMenu(
            PATH,
            { reply_msg: ["Перша", "Друга"] },
            {
                admins: [administrator(admin)],
            },
        );
        const menu = await openMenu(admin, "Book club", ...PATH);

        await pressRaw(telegram.message(admin.id, menu.message_id)!, binData(menu, 0), admin);

        expect(await storedSettings(group)).toMatchObject({ reply_msg: ["Друга"] });
        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({
                chat_id: owner.id,
                text: expect.stringContaining("reply_msg: Друга"),
            }),
        ]);
    });
});
