import { describe, expect, spyOn, test } from "bun:test";
import type { User } from "@grammyjs/types";
import {
    buttons,
    clickButton,
    createGroup,
    createUser,
    findButton,
    type IGroup,
    keyboard,
    pressRaw,
    privateChat,
    sendMessage,
    shown,
    storedSettings,
    telegram,
} from "../../support/bot";
import { db } from "../../support/fakePrisma";
import { reply, sentTexts } from "../conversations/conversationHelpers";
import { alerts, demote, isOn, NOT_ADMIN_ANYMORE } from "./menuHelpers";

const SETTINGS = { cas_check: false };

async function openHere(group: IGroup, from: User) {
    const command = await sendMessage({ chat: group, from, text: "/settings" });
    return { command, menu: telegram.lastHiddenMessage(group.id, from.id) };
}

describe("/settings in a group", () => {
    test("opens the menu there, for the admin alone, and removes the command", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [admin],
            settings: SETTINGS,
        });

        const { command, menu } = await openHere(group, admin);

        expect(shown(menu!)).toStartWith("Book club");
        expect(telegram.payloads("sendRichMessage")).toEqual([
            expect.objectContaining({
                chat_id: group.id,
                ephemeral_message_parameters: { receiver_user_id: admin.id },
            }),
        ]);
        expect(telegram.payloads("sendMessage")).toEqual([]);
        expect(telegram.message(group.id, command.message_id)).toBeUndefined();
    });

    test("its buttons work in place, and the last one closes it", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });
        const { menu } = await openHere(group, owner);

        await clickButton(menu!, "Спам і медіа", owner);
        await clickButton(menu!, "Видаляти ворожі гіфки", owner);
        expect(isOn(menu!, "Видаляти ворожі гіфки")).toBe(false);
        expect(await storedSettings(group)).toMatchObject({ gif: false });

        await clickButton(menu!, "‹ Головна", owner);
        expect(buttons(menu!).flat()).not.toContain("‹ Чати");
        await clickButton(menu!, "Закрити", owner);
        expect(telegram.current(menu!)).toBeUndefined();
        expect(telegram.calls("editMessageText")).toEqual([]);
        expect(telegram.calls("answerCallbackQuery")).toHaveLength(4);
    });

    test("in a topic opens there", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });

        await sendMessage({
            chat: group,
            from: owner,
            text: "/settings",
            message_thread_id: 77,
            is_topic_message: true,
        });

        expect(telegram.payloads("sendRichMessage")[0].message_thread_id).toBe(77);
    });

    test("works for an admin the database does not know yet", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({ owner, admins: [admin], settings: SETTINGS });
        db.links.delete(`${admin.id}:${group.id}`);

        const { menu } = await openHere(group, admin);
        expect(shown(menu!)).toStartWith("Test group");
        await clickButton(menu!, "Видаляти", admin);

        expect(await storedSettings(group)).toMatchObject({ ru_remove: false });
    });

    test("an admin demoted meanwhile is refused, and the menu disappears", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({ owner, admins: [admin], settings: SETTINGS });
        const { menu } = await openHere(group, admin);
        await demote(group, admin);

        await clickButton(menu!, "Видаляти", admin);

        expect(alerts()).toEqual([NOT_ADMIN_ANYMORE]);
        expect(await storedSettings(group)).toEqual(SETTINGS);
        expect(telegram.current(menu!)).toBeUndefined();
    });
});

describe("a press in a group", () => {
    test("on what is already chosen is answered and changes nothing", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });
        const { menu } = await openHere(group, owner);
        await clickButton(menu!, "Винятки", owner);
        telegram.clearCalls();

        await clickButton(menu!, "Модери", owner);

        expect(telegram.calls("answerCallbackQuery")).toHaveLength(1);
        expect(await storedSettings(group)).toEqual(SETTINGS);
    });

    // A client can send any data with a press on any message of the bot.
    test.each([
        "st:go:chats:0",
        "settings-main/0/0//x",
        "own/go:home",
        "own/act:open",
        "own/s.home:rr=0",
    ])("with made-up data (%p) on a message everybody sees does nothing", async (data) => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });
        await sendMessage({ chat: group, from: createUser(), text: "/settings" });
        const visible = telegram.lastBotMessage(group.id);

        await pressRaw(visible, data.replace("own", `st:${group.id}`), owner);

        expect(telegram.current(visible)).toEqual(visible);
        expect(await storedSettings(group)).toEqual(SETTINGS);
        expect(telegram.calls("answerCallbackQuery")).toHaveLength(1);
    });

    test("never asks for a value in the group", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });
        const { menu } = await openHere(group, owner);

        await pressRaw(menu!, `st:${group.id}/act.warn:type:ttl`, owner);

        expect(telegram.payloads("sendMessage")).toEqual([]);
    });
});

test("a command Telegram hides, or one with more text, is not deleted", async () => {
    const owner = createUser();
    const group = await createGroup({ owner, settings: SETTINGS });

    await sendMessage({ chat: group, from: owner, text: "/settings", message_id: 0 });
    await sendMessage({ chat: group, from: owner, text: "/settings будь ласка" });

    expect(telegram.calls("sendRichMessage")).toHaveLength(2);
    expect(telegram.calls("deleteMessage")).toEqual([]);
});

describe("when the menu cannot be shown in the group, a button leads to the private chat", () => {
    const expectLink = (group: IGroup) => {
        const link = telegram.lastBotMessage(group.id);
        expect(link.text).toBe("Налаштування доступні в діалозі з ботом.");
        const url = `https://t.me/test_cleaner_bot?start=home_${-group.id}`;
        expect(keyboard(link)).toEqual([[expect.objectContaining({ text: "Налаштування", url })]]);
    };

    test("for a member who is not an admin", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        expect((await openHere(group, createUser())).menu).toBeUndefined();
        expectLink(group);
    });

    test("for an admin who writes as the chat", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });

        await sendMessage({ chat: group, from: owner, sender_chat: group, text: "/settings" });

        expect(telegram.calls("sendRichMessage")).toEqual([]);
        expectLink(group);
    });

    test("when Telegram refuses the hidden message", async () => {
        const log = spyOn(console, "error").mockImplementation(() => {});
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });
        telegram.fail("sendRichMessage", { code: 400, description: "Bad Request: refused" });

        await openHere(group, owner);
        log.mockRestore();

        expectLink(group);
    });
});

describe("links from the group to the private chat", () => {
    const follow = (user: User, url: string) =>
        sendMessage({
            chat: privateChat(user),
            from: user,
            text: `/start ${new URL(url).searchParams.get("start")}`,
        });

    test("a value of one's own is asked for there, for this very chat", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: { ...SETTINGS, reply_ttl: 40 } });
        const { menu } = await openHere(group, owner);
        await clickButton(menu!, "Попередження", owner);
        telegram.clearCalls();

        await follow(owner, findButton(menu!, "40 с")!.url!);

        expect(sentTexts()).toEqual([expect.stringContaining("затримку видалення в секундах")]);
        expect(sentTexts()[0]).toEndWith(`id: ${group.id}`);
        await reply(owner, telegram.lastBotMessage(owner.id), { text: "55" });
        expect(await storedSettings(group)).toMatchObject({ reply_ttl: 55 });
    });

    test("the link of the group opens its settings at once", async () => {
        const owner = createUser();
        const group = await createGroup({ title: "Book club", owner, settings: SETTINGS });

        await follow(owner, `https://t.me/bot?start=home_${-group.id}`);

        expect(shown(telegram.lastBotMessage(owner.id))).toStartWith("Book club");
    });

    test("works for an admin the database does not know yet", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [admin],
            settings: SETTINGS,
        });
        db.links.delete(`${admin.id}:${group.id}`);

        await follow(admin, `https://t.me/bot?start=home_${-group.id}`);

        expect(shown(telegram.lastBotMessage(admin.id))).toStartWith("Book club");
    });

    test.each(["home", "ttl"])("somebody else's %s link opens nothing", async (what) => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });
        const stranger = createUser();

        await follow(stranger, `https://t.me/bot?start=${what}_${-group.id}`);

        expect(sentTexts()).toEqual([NOT_ADMIN_ANYMORE]);
        expect(shown(telegram.lastBotMessage(stranger.id))).toStartWith("Ваші чати");
    });
});
