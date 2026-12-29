import { describe, expect, test } from "bun:test";
import {
    buttons,
    clickButton,
    createGroup,
    createUser,
    findButton,
    privateChat,
    pressRaw,
    sendMessage,
    shown,
    storedSettings,
    telegram,
} from "../../support/bot";
import { alerts, demote, isOn, NOT_ADMIN_ANYMORE, openMenu, openSettings } from "./menuHelpers";

const GIFS = "Видаляти ворожі гіфки";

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

        expect(shown(menu)).toStartWith("Ваші чати");
        expect(chatButtons(menu).sort()).toEqual(["Book club", "Chess club"]);
    });

    test("a user without chats gets a hint how to make a chat appear", async () => {
        const menu = await openSettings(createUser());

        expect(chatButtons(menu)).toEqual([]);
        expect(shown(menu)).toContain("Поки немає чатів, які ви можете налаштувати.");
        expect(shown(menu)).toContain("Бот має бути в ньому адміністратором");
        expect(shown(menu)).toContain("@support_ok");
    });

    test("many chats are shown by pages", async () => {
        const owner = createUser();
        const titles = Array.from({ length: 17 }, (_, i) => `Club ${i + 1}.`);
        for (const title of titles) await createGroup({ title, owner, settings: { gif: false } });

        const menu = await openSettings(owner);
        expect(chatButtons(menu)).toEqual([...titles.slice(0, 15), "Наступні ›"]);
        await clickButton(menu, "Наступні ›", owner);

        expect(chatButtons(menu)).toEqual([...titles.slice(15), "‹ Попередні"]);
        await clickButton(menu, "‹ Попередні", owner);
        expect(chatButtons(menu)).toContain("Club 1.");
    });
});

describe("opening a chat", () => {
    test("shows the title of the chat, what the bot does there and all sections", async () => {
        const owner = createUser();
        await createGroup({ title: "Book club", owner, settings: { gif: false } });

        const menu = await openMenu(owner, "Book club");

        expect(shown(menu)).toStartWith("Book club\nЗа російську видаляє і попереджає.");
        expect(buttons(menu)).toEqual([
            ["✓ Видаляти", "✓ Попереджати"],
            ["Російська: помірно ›"],
            ["Попередження: на 30 с ›"],
            ["Спам і медіа: CAS, стікери ›"],
            ["Повільний режим: вимкнено ›"],
            ["Винятки: модератори ›"],
            ["Запити на вступ: вручну ›"],
            ["Копіювати чи скинути ›"],
            ["‹ Чати"],
        ]);
    });

    test("the back button returns to the list of chats", async () => {
        const owner = createUser();
        await createGroup({ title: "Book club", owner, settings: { gif: false } });
        const menu = await openMenu(owner, "Book club");

        await clickButton(menu, "‹ Чати", owner);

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
        const menu = await openMenu(formerAdmin, "Book club", "Спам і медіа");
        await demote(group, formerAdmin);
        telegram.clearCalls();

        await clickButton(menu, GIFS, formerAdmin);

        expect(alerts()).toEqual([NOT_ADMIN_ANYMORE]);
        expect(await storedSettings(group)).toEqual({ stickers: false });
        expect(shown(menu)).toStartWith("Ваші чати");
        expect(chatButtons(menu)).toEqual(["Chess club"]);
        await clickButton(menu, "Chess club", formerAdmin); // the redrawn list works
        expect(findButton(menu, "Спам і медіа")).toBeDefined();
    });

    test("a demoted admin loses access to an open menu even when the bot had not loaded the admins yet", async () => {
        const formerAdmin = createUser();
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            admins: [formerAdmin],
            settings: { stickers: false },
        });
        const menu = await openMenu(formerAdmin, "Book club", "Спам і медіа");
        await demote(group, formerAdmin);

        await clickButton(menu, GIFS, formerAdmin);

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
        const menu = await openMenu(intruder, "Own chat", "Спам і медіа");
        const data = findButton(menu, GIFS)!.data!.replace(/-\d+/, String(victim.id));
        await pressRaw(menu, data, intruder);

        expect(alerts()).toEqual([NOT_ADMIN_ANYMORE]);
        expect(await storedSettings(victim)).toEqual({ stickers: false });
    });

    test("a press on an outdated copy of the menu never switches the setting back", async () => {
        const owner = createUser();
        const group = await createGroup({
            title: "Book club",
            owner,
            settings: { stickers: false },
        });
        const first = await openMenu(owner, "Book club", "Спам і медіа");
        const second = await openMenu(owner, "Book club", "Спам і медіа");
        await clickButton(first, GIFS, owner);
        expect(isOn(second, GIFS)).toBe(true);

        await clickButton(second, GIFS, owner);

        expect(isOn(second, GIFS)).toBe(false);
        expect(await storedSettings(group)).toMatchObject({ gif: false });
    });

    test("a button of the menu the bot had before opens the new one", async () => {
        const owner = createUser();
        await createGroup({ title: "Book club", owner, settings: {} });
        const old = await sendMessage({ chat: privateChat(owner), from: owner, text: "old menu" });
        telegram.clearCalls();

        await pressRaw(old, "settings-main/0/0//h\uFFFDCw4", owner);

        expect(chatButtons(old)).toEqual(["Book club"]);
        expect(telegram.calls("answerCallbackQuery")).toHaveLength(1);
    });

    // For a message older than 48 hours Telegram sends only its id and chat with a button press.
    test("a button of an old message still works", async () => {
        const owner = createUser();
        const group = await createGroup({
            title: "Book club",
            owner,
            settings: { stickers: false },
        });
        const menu = await openMenu(owner, "Book club", "Спам і медіа");
        const { data } = findButton(menu, GIFS)!;

        const inaccessible = { message_id: menu.message_id, chat: menu.chat, date: 0 };
        await pressRaw(inaccessible as typeof menu, data!, owner);

        expect(isOn(menu, GIFS)).toBe(false);
        expect(await storedSettings(group)).toMatchObject({ gif: false });
    });

    test.each([
        "s.spam:zz=1",
        "s.spam:mg=2",
        "s.spam:mg",
        "s.spam:xm=kill",
        "s.spam:tm=-5",
        "s.nowhere:mg=no",
        "act.spam:explode",
        "act.spam:type:everything",
        "act.spam:close",
        "go:constructor",
    ])("made-up data (%p) changes nothing", async (data) => {
        const owner = createUser();
        const group = await createGroup({ title: "Book club", owner, settings: { gif: false } });
        const menu = await openMenu(owner, "Book club");

        await pressRaw(menu, `st:${group.id}/${data}`, owner);

        expect(await storedSettings(group)).toEqual({ gif: false });
        expect(telegram.calls("answerCallbackQuery")).toHaveLength(1);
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
        const booksMenu = await openMenu(owner, "Book club", "Спам і медіа");
        await openMenu(owner, "Chess club", "Спам і медіа");

        await clickButton(booksMenu, GIFS, owner);

        expect(await storedSettings(books)).toMatchObject({ gif: false });
        expect((await storedSettings(chess))?.gif).toBeUndefined();
    });
});
