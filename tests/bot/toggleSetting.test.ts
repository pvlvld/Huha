import { describe, expect, test } from "bun:test";
import { botOwner, createGroup, createUser, sendMessage, storedSettings, telegram } from "../support/bot";

describe("!toggle command", () => {
    test("a chat admin turns a setting on, and it is saved", async () => {
        const admin = createUser();
        const group = await createGroup({ admins: [admin], settings: { ru_threshold: 3 } });

        await sendMessage({ chat: group, from: admin, text: `!toggle ${group.id} ru_translit` });

        expect(telegram.payloads("sendMessage")).toEqual([{ chat_id: group.id, text: "Toggled ru_translit to true" }]);
        expect(await storedSettings(group)).toMatchObject({ ru_translit: true, ru_threshold: 3 });
    });

    test("an ordinary member cannot change settings", async () => {
        const stranger = createUser();
        const group = await createGroup({ owner: createUser(), settings: { ru_threshold: 3, cas_check: false } });

        await sendMessage({ chat: group, from: stranger, text: `!toggle ${group.id} ru_translit` });

        expect(telegram.calls("sendMessage")).toEqual([]);
        expect(await storedSettings(group)).toEqual({ ru_threshold: 3, cas_check: false });
    });

    test("the bot owner can change settings without being an admin", async () => {
        const group = await createGroup({ owner: createUser(), settings: { gif: false } });

        await sendMessage({ chat: group, from: botOwner, text: `!toggle ${group.id} gif` });

        expect(telegram.payloads("sendMessage")).toEqual([{ chat_id: group.id, text: "Toggled gif to true" }]);
    });

    test("a setting that is not an on/off switch is left alone", async () => {
        const admin = createUser();
        const group = await createGroup({ admins: [admin], settings: { ru_threshold: 3 } });

        await sendMessage({ chat: group, from: admin, text: `!toggle ${group.id} ru_threshold` });

        expect(telegram.calls("sendMessage")).toEqual([]);
        expect(await storedSettings(group)).toEqual({ ru_threshold: 3 });
    });

    // BUG?: the command checks admin rights in the chat where it is sent, not in the chat whose id it gets,
    // so an admin of any chat can change the settings of every other chat.
    test("an admin of one chat can change the settings of another chat", async () => {
        const admin = createUser();
        const own = await createGroup({ admins: [admin], settings: { ru_threshold: 3 } });
        const foreign = await createGroup({ owner: createUser(), settings: { ru_threshold: 3 } });

        await sendMessage({ chat: own, from: admin, text: `!toggle ${foreign.id} ru_translit` });

        expect(await storedSettings(foreign)).toMatchObject({ ru_translit: true });
    });

    // BUG?: without a linked channel, isFromAdmin compares two undefined ids and takes the sender for the
    // channel. The channel lookup is cached as -1 afterwards, so only the first message gets through.
    test("in a chat without a linked channel, the first message of any member passes as an admin's", async () => {
        const stranger = createUser();
        const group = await createGroup({
            owner: createUser(),
            linkedChannelId: null,
            settings: { ru_threshold: 3, cas_check: false },
        });
        const command = { chat: group, from: stranger, text: `!toggle ${group.id} ru_translit` };

        await sendMessage(command);
        await sendMessage(command);

        expect(telegram.payloads("sendMessage")).toEqual([{ chat_id: group.id, text: "Toggled ru_translit to true" }]);
    });
});
