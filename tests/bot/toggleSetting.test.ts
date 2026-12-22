import { describe, expect, test } from "bun:test";
import {
    botOwner,
    createGroup,
    createUser,
    sendMessage,
    storedSettings,
    telegram,
} from "../support/bot";

describe("!toggle command", () => {
    test("the bot owner turns a setting on without being an admin, and it is saved", async () => {
        const group = await createGroup({ owner: createUser(), settings: { ru_threshold: 3 } });

        await sendMessage({ chat: group, from: botOwner, text: `!toggle ${group.id} ru_translit` });

        expect(telegram.payloads("sendMessage")).toEqual([
            { chat_id: group.id, text: "Toggled ru_translit to true" },
        ]);
        expect(await storedSettings(group)).toMatchObject({ ru_translit: true, ru_threshold: 3 });
    });

    test.each(["a chat admin", "an ordinary member"])("%s cannot change settings", async (role) => {
        const sender = createUser();
        const admins = role === "a chat admin" ? [sender] : [];
        const group = await createGroup({
            owner: createUser(),
            admins,
            settings: { ru_threshold: 3, cas_check: false },
        });

        await sendMessage({ chat: group, from: sender, text: `!toggle ${group.id} ru_translit` });

        expect(telegram.calls("sendMessage")).toEqual([]);
        expect(await storedSettings(group)).toEqual({ ru_threshold: 3, cas_check: false });
    });

    test("a setting that is not an on/off switch is left alone", async () => {
        const group = await createGroup({ owner: createUser(), settings: { ru_threshold: 3 } });

        await sendMessage({
            chat: group,
            from: botOwner,
            text: `!toggle ${group.id} ru_threshold`,
        });

        expect(telegram.calls("sendMessage")).toEqual([]);
        expect(await storedSettings(group)).toEqual({ ru_threshold: 3 });
    });

    test("an admin of one chat cannot change the settings of another chat", async () => {
        const admin = createUser();
        const own = await createGroup({ admins: [admin], settings: { ru_threshold: 3 } });
        const foreign = await createGroup({ owner: createUser(), settings: { ru_threshold: 3 } });

        await sendMessage({ chat: own, from: admin, text: `!toggle ${foreign.id} ru_translit` });

        expect(await storedSettings(foreign)).toEqual({ ru_threshold: 3 });
    });

    test("a member of a chat without a linked channel cannot change settings", async () => {
        const group = await createGroup({
            owner: createUser(),
            linkedChannelId: null,
            settings: { ru_threshold: 3, cas_check: false },
        });

        await sendMessage({
            chat: group,
            from: createUser(),
            text: `!toggle ${group.id} ru_translit`,
        });

        expect(telegram.calls("sendMessage")).toEqual([]);
    });
});

test("one change of a setting asks for the member count once", async () => {
    const group = await createGroup({ settings: { ru_threshold: 3 } });

    await sendMessage({ chat: group, from: botOwner, text: `!toggle ${group.id} ru_translit` });

    expect(telegram.calls("getChatMemberCount")).toHaveLength(1);
});
