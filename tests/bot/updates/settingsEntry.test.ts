import { describe, expect, test } from "bun:test";
import type { User } from "@grammyjs/types";
import {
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

const REFUSAL = expect.objectContaining({
    text: "Схоже, що ти вже не адмін в цій групі :(",
    show_alert: true,
});

async function openSettings(user: User) {
    await sendMessage({ chat: privateChat(user), from: user, text: "/settings" });
    return telegram.lastBotMessage(user.id);
}

describe("which chats a person can configure", () => {
    test("exactly the chats where the person is an admin", async () => {
        const [user, stranger] = [createUser(), createUser()];
        const settings = { gif: false };
        await createGroup({ title: "Own chat", owner: user, settings });
        await createGroup({ title: "Moderated chat", owner: stranger, admins: [user], settings });
        await createGroup({ title: "Foreign chat", owner: stranger, members: [user], settings });

        const chats = buttons(await openSettings(user)).flat();

        expect(chats).toContain("Own chat");
        expect(chats).toContain("Moderated chat");
        expect(chats).not.toContain("Foreign chat");
    });

    test("a basic group is not offered, only supergroups are", async () => {
        const user = createUser();
        await createGroup({ title: "Supergroup", owner: user, settings: { gif: false } });
        db.groups.set(-4_000_001n, {
            id: -4_000_001n,
            name: "Basic group",
            username: null,
            settings: "{}",
            member_count: 3,
        });
        db.links.set(`${user.id}:-4000001`, {
            adminId: BigInt(user.id),
            groupId: -4_000_001n,
            status: "creator",
            has_moder_perm: true,
        });

        const chats = buttons(await openSettings(user)).flat();

        expect(chats).toContain("Supergroup");
        expect(chats).not.toContain("Basic group");
    });
});

describe("rights are verified with Telegram when a chat is opened", () => {
    test("a former admin loses this chat, but keeps the others", async () => {
        const user = createUser();
        const settings = { gif: false };
        const lost = await createGroup({
            title: "Lost chat",
            owner: createUser(),
            admins: [user],
            settings,
        });
        await createGroup({ title: "Own chat", owner: user, settings });
        const menu = await openSettings(user);

        telegram.addChat({
            info: lost,
            members: new Map([[user.id, member(user)]]),
            memberCount: 2,
        });
        await clickButton(menu, "Lost chat", user);

        expect(telegram.payloads("answerCallbackQuery")).toContainEqual(REFUSAL);
        expect(buttons(menu).flat()).toContain("Own chat");
        expect(buttons(menu).flat()).not.toContain("Lost chat");
    });

    test("if Telegram does not answer, the person is refused but stays an admin in the database", async () => {
        const user = createUser();
        await createGroup({ title: "Own chat", owner: user, settings: { gif: false } });
        const menu = await openSettings(user);
        telegram.fail("getChatMember", { code: 500, description: "Internal Server Error" });

        await clickButton(menu, "Own chat", user);
        expect(telegram.payloads("answerCallbackQuery")).toContainEqual(REFUSAL);
        expect(buttons(menu).flat()).toContain("Own chat");

        await clickButton(menu, "Own chat", user);
        expect(telegram.message(user.id, menu.message_id)?.text).toContain(
            'Налаштування: "Own chat"',
        );
    });
});
