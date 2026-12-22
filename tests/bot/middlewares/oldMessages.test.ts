import type { Update } from "@grammyjs/types";
import { beforeEach, describe, expect, setSystemTime, test } from "bun:test";
import {
    administrator,
    buttons,
    clickButton,
    createGroup,
    createUser,
    editMessage,
    member,
    privateChat,
    sendMessage,
    sendUpdate,
    telegram,
} from "../../support/bot";
import { db } from "../../support/fakePrisma";
import { BLOCKED_STICKER_SET, changeMember, sticker, wasDeleted } from "../updates/content";

const NOW = 1_900_000_000;
const SETTINGS = { cas_check: false, media_restrict_type: "off" } as const;

beforeEach(() => {
    setSystemTime(new Date(NOW * 1000));
});

/** The bot gets everything that was sent while it was down once it is back. */
describe("messages that were sent while the bot was not running", () => {
    test.each([
        [59, true],
        [60, false],
        [3600, false],
    ])("a message sent %d seconds ago is checked: %p", async (age, checked) => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        const message = await sendMessage({
            chat: group,
            from: createUser(),
            date: NOW - age,
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(wasDeleted(message)).toBe(checked);
    });

    test("old commands are not answered", async () => {
        const user = createUser();

        await sendMessage({
            chat: privateChat(user),
            from: user,
            text: "/settings",
            date: NOW - 60,
        });

        expect(telegram.calls()).toEqual([]);
    });

    test("a message from the future is checked, so a wrong server clock does no harm", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        const message = await sendMessage({
            chat: group,
            from: createUser(),
            date: NOW + 300,
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(wasDeleted(message)).toBe(true);
    });

    test("buttons work no matter how old their message is", async () => {
        const owner = createUser();
        await createGroup({ title: "Book club", owner, settings: SETTINGS });
        await sendMessage({ chat: privateChat(owner), from: owner, text: "/settings" });
        const menu = telegram.lastBotMessage(owner.id);

        setSystemTime(new Date((NOW + 24 * 3600) * 1000));
        await clickButton(menu, "Book club", owner);

        expect(buttons(menu).flat()).toContain("🔙 Назад");
    });

    test("role changes are not messages and always count", async () => {
        const [owner, user] = [createUser(), createUser()];
        const group = await createGroup({ owner, settings: SETTINGS });
        const change = changeMember(group, owner, member(user), administrator(user));
        setSystemTime(new Date((NOW + 3600) * 1000));
        await change;

        expect(db.links.has(`${user.id}:${group.id}`)).toBe(true);
    });

    test("an edit is checked however old the message is", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });
        const aged = await sendMessage({ chat: group, from: createUser(), text: "ok" });
        setSystemTime(new Date((NOW + 3600) * 1000));
        await editMessage(aged, { text: "ыыы" });

        expect(wasDeleted(aged)).toBe(true);
    });

    test("an edit made while the bot was not running is skipped like other old updates", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });
        const message = await sendMessage({ chat: group, from: createUser(), text: "ok" });
        const edited = { ...message, text: "ыыы", edit_date: NOW };
        setSystemTime(new Date((NOW + 60) * 1000));
        await sendUpdate({ edited_message: edited } as Partial<Update>);

        expect(wasDeleted(message)).toBe(false);
    });
});
