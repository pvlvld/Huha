import { describe, expect, test } from "bun:test";
import type { Message } from "@grammyjs/types";
import { updateChatSettingsParam } from "../../../src/modules/chat-settings";
import {
    administrator,
    bot,
    clickButton,
    createUser,
    findButton,
    keyboard,
    pressRaw,
    shown,
    storedSettings,
    telegram,
} from "../../support/bot";
import { alerts, isOn, openMenu, ownerInMenu, toasts } from "./menuHelpers";

const WARN = ["Попередження"];
const TEXTS = [...WARN, "Тексти"];

describe("warnings", () => {
    test("switching them off hides their options but keeps them", async () => {
        const { owner, group, menu } = await ownerInMenu(WARN, { reply_ttl: 60 });

        await clickButton(menu, "Відповідати порушнику", owner);
        expect(findButton(menu, "Тексти")).toBeUndefined();
        expect(shown(menu)).toContain("Бот видаляє мовчки");

        await clickButton(menu, "Відповідати порушнику", owner);
        expect(isOn(menu, "1 хв")).toBe(true);
        expect(await storedSettings(group)).toMatchObject({ reply_ttl: 60 });
    });

    test("a time to remove them after switches the removal on", async () => {
        const { owner, group, menu } = await ownerInMenu(WARN, { reply_ttl: 60 });

        await clickButton(menu, "Не прибирати", owner);
        expect(await storedSettings(group)).toMatchObject({ reply_remove: false });
        expect(isOn(menu, "1 хв")).toBe(false);

        await clickButton(menu, "5 хв", owner);
        expect(await storedSettings(group)).toMatchObject({ reply_ttl: 300 });
        expect(await storedSettings(group)).not.toHaveProperty("reply_remove");
    });
});

describe("texts of warnings", () => {
    /** The data of the bin under the text in this place. */
    const binData = (menu: Message, index: number) =>
        keyboard(menu)
            .flat()
            .filter((button) => button.text === "Видалити")[index].data!;

    test("are shown the way the chat sees them", async () => {
        const { menu } = await ownerInMenu(TEXTS, {
            reply_msg: ["<b>%NAME%</b>, українською!\n%REASON_UK%", "A & B &lt;3"],
        });

        const html = telegram.current(menu)!.rich_html!;
        expect(html).toContain(
            "<blockquote><b><b>Олена</b></b>, українською!<br>дякую</blockquote>",
        );
        expect(html).toContain("<blockquote>A &amp; B &lt;3</blockquote>");
    });

    // One such tag would make Telegram refuse the whole screen.
    test.each([
        "<tg-emoji emoji-id='1'>x</tg-emoji>",
        `<a href='https://t.me'>x</a>`,
        "<b>x",
        "x</b>",
        "<b><i>x</b></i>",
        '<b href="https://t.me">x</b>',
        "<a>x</a>",
        "1 < 2 > 0",
        `<a href="https://t.me/?a=1&b=2">%NAME%</a>`,
    ])("with unusual markup (%p) do not break the screen", async (text) => {
        const { menu } = await ownerInMenu(TEXTS, { reply_msg: [text] });

        expect(shown(menu)).toStartWith("Тексти попереджень");
    });

    test("the only text cannot be deleted", async () => {
        const { owner, group, menu } = await ownerInMenu(TEXTS, { reply_msg: ["Перша", "Друга"] });
        const [first, second] = [binData(menu, 0), binData(menu, 1)];

        await pressRaw(menu, first, owner);
        await clickButton(menu, "Видалити", owner);
        expect(toasts()).toEqual(["Текст видалено"]);
        expect(findButton(menu, "Видалити")).toBeUndefined();

        await pressRaw(menu, second, owner);
        expect(shown(menu)).toStartWith("Цього тексту вже немає");
        await pressRaw(menu, second.replace("go:", "act.deltext:"), owner);
        expect(alerts()).toEqual(["Цього тексту вже немає."]);
        expect(await storedSettings(group)).toMatchObject({ reply_msg: ["Друга"] });
    });

    test("one can change their mind", async () => {
        const { owner, group, menu } = await ownerInMenu(TEXTS, { reply_msg: ["Перша", "Друга"] });

        await clickButton(menu, "Видалити", owner);
        expect(shown(menu)).toStartWith("Видалити текст?\nПерша");
        await clickButton(menu, "Скасувати", owner);

        expect(shown(menu)).toStartWith("Тексти попереджень");
        expect(await storedSettings(group)).toEqual({ reply_msg: ["Перша", "Друга"] });
    });

    test("at the maximum count none can be added", async () => {
        const { menu } = await ownerInMenu(TEXTS, {
            reply_msg: ["1", "2", "3"],
            reply_max_amount: 3,
        });

        expect(findButton(menu, "Додати текст")).toBeUndefined();
        expect(findButton(menu, "Видалити")).toBeDefined();
    });

    test("the text the user saw is deleted, even if the list changed meanwhile", async () => {
        const { owner, group, menu } = await ownerInMenu(TEXTS, {
            reply_msg: ["Перша", "Друга", "Третя"],
        });
        await clickButton(menu, "Видалити", owner);
        await updateChatSettingsParam(bot.api, BigInt(group.id), {
            reply_msg: ["Нова", "Перша", "Третя"],
        });

        await clickButton(menu, "Видалити", owner);

        expect(await storedSettings(group)).toMatchObject({ reply_msg: ["Нова", "Третя"] });
    });

    test("a text added while another is deleted is kept", async () => {
        const { owner, group, menu } = await ownerInMenu(TEXTS, { reply_msg: ["Перша", "Друга"] });
        await clickButton(menu, "Видалити", owner);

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
        await clickButton(menu, "Видалити", owner);

        expect(added).toBe(true);
        expect(await storedSettings(group)).toMatchObject({ reply_msg: ["Друга", "Нова"] });
    });

    test("the owner is told when an admin deletes a text", async () => {
        const admin = createUser();
        const { owner } = await ownerInMenu(
            TEXTS,
            { reply_msg: ["Перша", "Друга"] },
            { admins: [administrator(admin)] },
        );
        const menu = await openMenu(admin, "Book club", ...TEXTS, "Видалити");

        await clickButton(menu, "Видалити", admin);

        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({
                chat_id: owner.id,
                text: expect.stringContaining("reply_msg: Друга"),
            }),
        ]);
    });
});
