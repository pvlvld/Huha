import { describe, expect, test } from "bun:test";
import {
    buttons,
    clickButton,
    createGroup,
    createUser,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
import {
    alerts,
    BACK,
    demote,
    label,
    NOT_ADMIN_ANYMORE,
    openMenu,
    openSettings,
    pressRaw,
} from "./menuHelpers";

const chatButtons = (menu: Parameters<typeof buttons>[0]) =>
    buttons(menu)
        .flat()
        .filter((text) => text !== "Додати бота в чат");

describe("list of chats in /settings", () => {
    test("shows every chat the user administers and no other chat", async () => {
        const admin = createUser();
        await createGroup({ title: "Book club", owner: admin, settings: { gif: false } });
        await createGroup({
            title: "Chess club",
            owner: createUser(),
            admins: [admin],
            settings: { gif: false },
        });
        await createGroup({
            title: "Foreign club",
            owner: createUser(),
            members: [admin],
            settings: { gif: false },
        });

        const menu = await openSettings(admin);

        expect(menu.text).toBe("🇺🇦 Налаштування чатів.");
        expect(chatButtons(menu).sort()).toEqual(["Book club", "Chess club"]);
    });

    test("a user without chats gets a hint how to make a chat appear", async () => {
        const user = createUser();

        const menu = await openSettings(user);
        expect(chatButtons(menu)).toEqual(["Чатів не знайдено", "?"]);
        await clickButton(menu, "?", user);

        expect(alerts()).toHaveLength(1);
        expect(alerts()[0]).toContain("впевніться, що він має права адміністратора");
        expect(alerts()[0]).toEndWith("звертайтеся до @support_ok");
    });

    test("in a group the command shows a link to the private chat instead of the settings", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: { gif: false } });

        await sendMessage({ chat: group, from: owner, text: "/settings" });

        expect(buttons(telegram.lastBotMessage(group.id))).toEqual([["Налаштування"]]);
        expect(telegram.payloads("sendMessage")).toHaveLength(1);
        expect(
            telegram.payloads("sendMessage")[0].reply_markup.inline_keyboard[0][0].url,
        ).toStartWith("tg://resolve");
    });
});

describe("opening a chat", () => {
    test("shows the title and id of the chat and all sections", async () => {
        const owner = createUser();
        const group = await createGroup({ title: "Book club", owner, settings: { gif: false } });

        const menu = await openMenu(owner, "Book club");

        expect(telegram.message(owner.id, menu.message_id)?.text).toBe(
            `Налаштування: "Book club"\nid: ${group.id}`,
        );
        expect(buttons(menu).flat()).toEqual([
            "російська",
            "Попередження",
            "CAS / Спам",
            "Медіа",
            "Запити на вступ",
            "Ігнорування",
            "Повільний режим",
            "Копіювати налаштування",
            "Скинути налаштування",
            BACK,
        ]);
    });

    test("the back button returns to the list of chats", async () => {
        const owner = createUser();
        await createGroup({ title: "Book club", owner, settings: { gif: false } });
        const menu = await openMenu(owner, "Book club");

        await clickButton(menu, BACK, owner);

        expect(telegram.message(owner.id, menu.message_id)?.text).toBe("Налаштування");
        expect(chatButtons(menu)).toEqual(["Book club"]);
    });

    test("is refused while the bot is not an admin of the chat", async () => {
        const owner = createUser();
        await createGroup({
            title: "Book club",
            owner,
            botRights: false,
            settings: { gif: false },
        });
        const menu = await openSettings(owner);

        await clickButton(menu, "Book club", owner);

        expect(alerts()).toEqual([expect.stringContaining("Бот має бути адміністратором.")]);
        expect(chatButtons(menu)).toEqual(["Book club"]);
    });

    test("is refused when Telegram cannot confirm that the user is an admin, but the chat stays in the list", async () => {
        const owner = createUser();
        await createGroup({ title: "Book club", owner, settings: { gif: false } });
        const menu = await openSettings(owner);
        telegram.fail("getChatMember", {
            code: 400,
            description: "Bad Request: CHAT_ADMIN_REQUIRED",
        });

        await clickButton(menu, "Book club", owner);

        expect(alerts()).toEqual([NOT_ADMIN_ANYMORE]);
        expect(chatButtons(menu)).toEqual(["Book club"]);
    });

    test("a refused former admin loses only that chat", async () => {
        const formerAdmin = createUser();
        const lost = await createGroup({
            title: "Book club",
            owner: createUser(),
            admins: [formerAdmin],
            settings: { gif: false },
        });
        await createGroup({ title: "Chess club", owner: formerAdmin, settings: { gif: false } });
        const menu = await openSettings(formerAdmin);
        telegram.removeMember(lost.id, formerAdmin.id);

        await clickButton(menu, "Book club", formerAdmin);

        expect(chatButtons(menu)).toEqual(["Chess club"]);
    });
});

describe("access to the settings of an opened chat", () => {
    test("an admin who was demoted while the menu was open cannot change anything", async () => {
        const formerAdmin = createUser();
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            admins: [formerAdmin],
            settings: { stickers: false },
        });
        await createGroup({ title: "Chess club", owner: formerAdmin, settings: { gif: false } });
        await sendMessage({ chat: group, from: formerAdmin, text: "Добрий день" }); // the bot now knows the admins
        const menu = await openMenu(formerAdmin, "Book club", "Медіа");
        await demote(group, formerAdmin);
        telegram.clearCalls();

        await clickButton(menu, "Гіфки", formerAdmin);

        expect(alerts()).toEqual([NOT_ADMIN_ANYMORE]);
        expect(await storedSettings(group)).toEqual({ stickers: false });
        expect(telegram.message(formerAdmin.id, menu.message_id)?.text).toBe("Налаштування");
        expect(chatButtons(menu)).toEqual(["Chess club"]);
        await clickButton(menu, "Chess club", formerAdmin); // the redrawn list works
        expect(label(menu, "Медіа")).toBeDefined();
    });

    test("a demoted admin loses access to an open menu even when the bot had not loaded the admins yet", async () => {
        const formerAdmin = createUser();
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            admins: [formerAdmin],
            settings: { stickers: false },
        });
        const menu = await openMenu(formerAdmin, "Book club", "Медіа");
        await demote(group, formerAdmin);

        await clickButton(menu, "Гіфки", formerAdmin);

        expect(alerts()).toEqual([NOT_ADMIN_ANYMORE]);
        expect(await storedSettings(group)).toEqual({ stickers: false });
    });

    test("an admin of one chat cannot use the menu with the id of another chat", async () => {
        const intruder = createUser();
        await createGroup({ title: "Own chat", owner: intruder, settings: { gif: false } });
        const victim = await createGroup({
            title: "Book club",
            owner: createUser(),
            settings: { stickers: false },
        });
        const menu = await openMenu(intruder, "Own chat", "Медіа");
        const current = telegram.message(intruder.id, menu.message_id)!;
        const button = current
            .reply_markup!.inline_keyboard.flat()
            .find((b) => b.text.startsWith("Гіфки"))!;

        const forged = {
            ...current,
            text: `Налаштування: "Book club"\nid: ${victim.id}`,
        } as typeof menu;
        await pressRaw(forged, (button as { callback_data: string }).callback_data, intruder);

        expect(alerts()).toEqual([NOT_ADMIN_ANYMORE]);
        expect(await storedSettings(victim)).toEqual({ stickers: false });
    });

    test("a press on an outdated copy of the menu refreshes it instead of switching the setting back", async () => {
        const owner = createUser();
        const group = await createGroup({
            title: "Book club",
            owner,
            settings: { stickers: false },
        });
        const first = await openMenu(owner, "Book club", "Медіа");
        const second = await openMenu(owner, "Book club", "Медіа");
        await clickButton(first, "Гіфки", owner);
        expect(buttons(second)[1][0]).toBe("Гіфки 🟢");

        await clickButton(second, "Гіфки", owner);

        expect(buttons(second)[1][0]).toBe("Гіфки 🔴");
        expect(await storedSettings(group)).toMatchObject({ gif: false });
    });

    // The data of the "Book club" button as sent while the menu also had a donation button. The menu plugin
    // hashes the whole layout into it.
    test("a press on a copy of the menu from an older layout redraws it", async () => {
        const owner = createUser();
        await createGroup({ title: "Book club", owner, settings: {} });
        const menu = await openSettings(owner);
        telegram.clearCalls();

        await pressRaw(menu, "settings-main/0/0//h\uFFFDCw4", owner);

        expect(telegram.calls("editMessageReplyMarkup")).toHaveLength(1);
        expect(telegram.calls("editMessageText")).toEqual([]);
        await clickButton(menu, "Book club", owner);
        expect(telegram.lastBotMessage(owner.id).text).toContain('Налаштування: "Book club"');
    });

    test("two open menus change only their own chat", async () => {
        const owner = createUser();
        const books = await createGroup({
            title: "Book club",
            owner,
            settings: { stickers: false },
        });
        const chess = await createGroup({
            title: "Chess club",
            owner,
            settings: { stickers: false },
        });
        const booksMenu = await openMenu(owner, "Book club", "Медіа");
        await openMenu(owner, "Chess club", "Медіа");

        await clickButton(booksMenu, "Гіфки", owner);

        expect(await storedSettings(books)).toMatchObject({ gif: false });
        expect((await storedSettings(chess))?.gif).toBeUndefined();
    });
});
