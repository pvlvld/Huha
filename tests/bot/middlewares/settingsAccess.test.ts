import { describe, expect, test } from "bun:test";
import type { User } from "@grammyjs/types";
import {
    administrator,
    buttons,
    clickButton,
    createGroup,
    createUser,
    member,
    findButton,
    pressRaw,
    privateChat,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
import { breakDatabase } from "../../support/fakePrisma";
import { changeMember } from "../updates/content";

const REFUSAL = expect.objectContaining({
    text: "Схоже, що ти вже не адмін в цій групі :(",
    show_alert: true,
});
const SETTINGS = { slow_mode_minutes: 5 };

/** Leaves the menu open on a page with buttons that change settings of the chat. */
async function openSlowModePage(user: User, title: string) {
    await sendMessage({ chat: privateChat(user), from: user, text: "/settings" });
    const menu = telegram.lastBotMessage(user.id);
    await clickButton(menu, title, user);
    await clickButton(menu, "Повільний режим", user);
    telegram.clearCalls();
    return menu;
}

describe("buttons inside the settings of a chat", () => {
    test("a former admin with an open menu is refused on every click and sent back to the list of chats", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [admin],
            settings: SETTINGS,
        });
        const menu = await openSlowModePage(admin, "Book club");
        await sendMessage({ chat: group, from: owner, text: "ok" }); // The bot knows the admins of the chat.
        await changeMember(group, owner, administrator(admin), member(admin));

        const stale = structuredClone(telegram.message(admin.id, menu.message_id)!);
        const { data } = findButton(menu, "5 хв")!;

        await clickButton(menu, "5 хв", admin);
        await pressRaw(stale, data!, admin);

        expect(telegram.payloads("answerCallbackQuery")).toEqual([REFUSAL, REFUSAL]);
        expect(await storedSettings(group)).toEqual(SETTINGS);
        expect(buttons(menu).flat()).not.toContain("5 хв");
    });

    test("a click of a former admin changes nothing even if Telegram refuses the alert", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [admin],
            settings: SETTINGS,
        });
        const menu = await openSlowModePage(admin, "Book club");
        await sendMessage({ chat: group, from: owner, text: "ok" });
        await changeMember(group, owner, administrator(admin), member(admin));
        telegram.fail("answerCallbackQuery", {
            code: 400,
            description: "Bad Request: query is too old",
        });

        await clickButton(menu, "5 хв", admin);

        expect(telegram.calls("answerCallbackQuery")).toHaveLength(1);
        expect(await storedSettings(group)).toEqual(SETTINGS);
    });

    test("a click does not ask Telegram for the rights again", async () => {
        const owner = createUser();
        const group = await createGroup({ title: "Book club", owner, settings: SETTINGS });
        const menu = await openSlowModePage(owner, "Book club");

        await clickButton(menu, "5 хв", owner);

        expect(await storedSettings(group)).toMatchObject({ slow_mode: true });
        expect(telegram.calls("getChatMember")).toEqual([]);
        expect(telegram.payloads("answerCallbackQuery")).not.toContainEqual(REFUSAL);
    });

    test("nobody gets in while the database is down", async () => {
        const owner = createUser();
        await createGroup({ title: "Book club", owner, settings: SETTINGS });
        const menu = await openSlowModePage(owner, "Book club");
        breakDatabase();

        await clickButton(menu, "5 хв", owner);

        expect(telegram.payloads("answerCallbackQuery")).toEqual([REFUSAL]);
    });
});
