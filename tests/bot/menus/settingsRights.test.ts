import { describe, expect, test } from "bun:test";
import type { User } from "@grammyjs/types";
import {
    administrator,
    botOwner,
    buttons,
    clickButton,
    createGroup,
    createUser,
    type IGroup,
    sendUpdate,
    shown,
    storedSettings,
    telegram,
} from "../../support/bot";
import { reply, sentTexts } from "../conversations/conversationHelpers";
import { alerts, openMenu, openSettings } from "./menuHelpers";

const RIGHTS =
    "Налаштування доступні лише власнику чату та адмінам, які мають права видаляти повідомлення та обмежувати учасників.";
const MISSING = ["can_delete_messages", "can_restrict_members"] as const;

/** Telegram changes the rights of an admin. `notify` is the chat_member update the bot normally gets. */
async function setRights(
    group: IGroup,
    user: User,
    rights: Parameters<typeof administrator>[1],
    notify = true,
) {
    const before = administrator(user);
    const after = administrator(user, rights);
    telegram.setMember(group.id, after);
    if (!notify) return;
    await sendUpdate({
        chat_member: {
            chat: { ...group },
            from: { ...user },
            date: Math.floor(Date.now() / 1000),
            old_chat_member: before,
            new_chat_member: after,
        },
    } as Parameters<typeof sendUpdate>[0]);
}

const chatButtons = (menu: Parameters<typeof buttons>[0]) => buttons(menu).flat();

describe("who may configure a chat", () => {
    for (const right of MISSING) {
        test(`an admin without ${right} does not get the chat and reads which rights are needed`, async () => {
            const weak = createUser();
            await createGroup({
                title: "Book club",
                owner: createUser(),
                admins: [administrator(weak, { [right]: false })],
                settings: { gif: false },
            });

            const menu = await openSettings(weak);
            expect(chatButtons(menu)).not.toContain("Book club");
            expect(shown(menu)).toContain(
                "у вас мають бути права «Видалення повідомлень» і «Блокування користувачів»",
            );
        });

        test(`losing ${right} unnoticed closes the chat on entry`, async () => {
            const admin = createUser();
            const group = await createGroup({
                title: "Book club",
                owner: createUser(),
                admins: [admin],
                settings: { gif: false },
            });
            const menu = await openSettings(admin);
            await setRights(group, admin, { [right]: false }, false);

            await clickButton(menu, "Book club", admin);

            expect(alerts()).toEqual([RIGHTS]);
            expect(chatButtons(menu)).not.toContain("Book club");
        });
    }

    test("losing a right while a submenu is open stops the next button", async () => {
        const admin = createUser();
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            admins: [admin],
            settings: { gif: false },
        });
        const menu = await openMenu(admin, "Book club", "Спам і медіа");
        await setRights(group, admin, { can_restrict_members: false });
        telegram.clearCalls();

        await clickButton(menu, "Видаляти ворожі гіфки", admin);

        expect(alerts()).toEqual([RIGHTS]);
        expect(await storedSettings(group)).toEqual({ gif: false });
    });

    test("losing a right while a question is open stops the answer", async () => {
        const admin = createUser();
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            admins: [admin],
            settings: { reply_ttl: 40 },
        });
        const menu = await openMenu(admin, "Book club", "Попередження");
        await clickButton(menu, "40 с", admin);
        const asked = telegram.lastBotMessage(admin.id);
        await setRights(group, admin, { can_delete_messages: false });
        telegram.clearCalls();

        await reply(admin, asked, { text: "55" });

        expect(sentTexts()).toEqual([RIGHTS]);
        expect(await storedSettings(group)).toMatchObject({ reply_ttl: 40 });
    });

    test("an anonymous creator and an anonymous moderator keep the chat", async () => {
        const [owner, anonymous] = [createUser(), createUser()];
        await createGroup({
            title: "Book club",
            admins: [
                { status: "creator", user: owner, is_anonymous: true },
                administrator(anonymous, { is_anonymous: true }),
            ],
            settings: { gif: false },
        });

        for (const user of [owner, anonymous]) {
            const menu = await openMenu(user, "Book club");
            expect(chatButtons(menu)).toContain("Копіювати чи скинути ›");
        }
    });

    test("the bot owner keeps access as an admin without the rights", async () => {
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            admins: [
                administrator(botOwner, {
                    can_delete_messages: false,
                    can_restrict_members: false,
                }),
            ],
            settings: { gif: false },
        });

        const menu = await openMenu(botOwner, "Book club", "Спам і медіа");
        await clickButton(menu, "Видаляти ворожі гіфки", botOwner);

        // A default value is not stored.
        expect(await storedSettings(group)).not.toHaveProperty("gif");
    });
});
