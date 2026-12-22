import { describe, expect, test } from "bun:test";
import {
    administrator,
    BOT_USER,
    buttons,
    clickButton,
    createGroup,
    createUser,
    member,
    privateChat,
    sendMessage,
    telegram,
} from "../../support/bot";
import { db } from "../../support/fakePrisma";
import { changeMember } from "./content";

const NEEDS_ADMIN = expect.objectContaining({
    text: expect.stringContaining("Бот має бути адміністратором."),
    show_alert: true,
});

async function openChatSettings(owner: ReturnType<typeof createUser>, title: string) {
    await sendMessage({ chat: privateChat(owner), from: owner, text: "/settings" });
    const menu = telegram.lastBotMessage(owner.id);
    await clickButton(menu, title, owner);
    return menu;
}

describe("the rights of the bot change", () => {
    test("settings open as soon as the bot is promoted, although it was refused a moment ago", async () => {
        const owner = createUser();
        const group = await createGroup({
            title: "Book club",
            owner,
            botRights: false,
            settings: { gif: false },
        });
        await openChatSettings(owner, "Book club");
        expect(telegram.payloads("answerCallbackQuery")).toContainEqual(NEEDS_ADMIN);
        telegram.clearCalls();

        await changeMember(
            group,
            owner,
            member(BOT_USER),
            administrator(BOT_USER),
            "my_chat_member",
        );
        const menu = await openChatSettings(owner, "Book club");

        expect(telegram.payloads("answerCallbackQuery")).not.toContainEqual(NEEDS_ADMIN);
        expect(telegram.message(owner.id, menu.message_id)?.text).toContain(String(group.id));
    });

    test("settings are refused as soon as the bot is demoted", async () => {
        const owner = createUser();
        const group = await createGroup({ title: "Book club", owner, settings: { gif: false } });
        await openChatSettings(owner, "Book club");
        telegram.clearCalls();

        await changeMember(
            group,
            owner,
            administrator(BOT_USER),
            member(BOT_USER),
            "my_chat_member",
        );
        const menu = await openChatSettings(owner, "Book club");

        expect(telegram.payloads("answerCallbackQuery")).toContainEqual(NEEDS_ADMIN);
        expect(buttons(menu).flat()).toContain("Book club");
    });

    test("nothing changes when the admins of the chat cannot be read", async () => {
        const owner = createUser();
        const group = await createGroup({ title: "Book club", owner, settings: { gif: false } });
        await openChatSettings(owner, "Book club");
        telegram.clearCalls();
        telegram.fail("getChatAdministrators", {
            code: 400,
            description: "Bad Request: member list is inaccessible",
        });

        await changeMember(
            group,
            owner,
            administrator(BOT_USER),
            member(BOT_USER),
            "my_chat_member",
        );
        await openChatSettings(owner, "Book club");

        expect(telegram.payloads("answerCallbackQuery")).not.toContainEqual(NEEDS_ADMIN);
    });

    test("a promoted bot is not stored among the admins of the chat", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, botRights: false, settings: { gif: false } });
        const storedAdmins = () => [...db.links.values()].map((link) => link.adminId);
        expect(storedAdmins()).toEqual([BigInt(owner.id)]);

        await changeMember(
            group,
            owner,
            member(BOT_USER),
            administrator(BOT_USER),
            "my_chat_member",
        );
        expect(storedAdmins()).toEqual([BigInt(owner.id)]);

        await changeMember(
            group,
            owner,
            administrator(BOT_USER),
            member(BOT_USER),
            "my_chat_member",
        );
        expect(storedAdmins()).toEqual([BigInt(owner.id)]);
    });
});
