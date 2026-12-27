import { beforeEach, describe, expect, test } from "bun:test";
import {
    botOwner,
    createGroup,
    createUser,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
import { stubHttp } from "../../support/network";
import { actions, anonymousAdminOf, existingMessage, roleChat } from "./helpers";

// What each command does is covered in moderationCommands.test.ts and toggleSetting.test.ts. Here: who may use it.

const COMMANDS = [
    ["!ban", "banChatMember"],
    ["!unban", "unbanChatMember"],
    ["!wipe", "banChatMember"],
    ["!del", "deleteMessage"],
    ["!toggle gif", "sendMessage"],
] as const;

const { group } = roleChat;
const reply = () => existingMessage({ chat: group, from: createUser(), text: "hello" });

// Whoever may not use a command is checked like anybody else, CAS included.
beforeEach(() => stubHttp("https://api.cas.chat/", () => Response.json({ ok: false })));

describe.each(COMMANDS)("%s", (text, effect) => {
    test("works for the owner of the chat, and for the bot owner, who is not even in it", async () => {
        for (const from of [roleChat.owner, botOwner]) {
            telegram.clearCalls();
            await sendMessage({ chat: group, from, text, reply_to_message: reply() });
            expect(actions()).toContain(effect);
        }
    });

    test("does nothing for other admins, anonymous ones, members and owners of other chats", async () => {
        const stranger = createUser();
        await createGroup({ owner: stranger });
        const { moderator, limitedAdmin, member } = roleChat;

        for (const sender of [
            { from: moderator },
            { from: limitedAdmin },
            { from: member },
            { from: stranger },
            anonymousAdminOf(group),
        ])
            await sendMessage({ chat: group, ...sender, text, reply_to_message: reply() });

        expect(actions()).toEqual([]);
    });
});

describe("!toggle with the id of a chat", () => {
    const twoChats = async () => {
        const owner = createUser();
        const own = await createGroup({ owner, settings: { gif: false } });
        const other = await createGroup({ owner: createUser(), settings: { gif: false } });
        return { owner, own, other };
    };

    test("changes another chat only for the bot owner", async () => {
        const { owner, own, other } = await twoChats();
        const text = `!toggle ${other.id} gif`;

        await sendMessage({ chat: own, from: owner, text });
        expect(await storedSettings(other)).toEqual({ gif: false });

        await sendMessage({ chat: own, from: botOwner, text });
        expect(await storedSettings(other)).not.toHaveProperty("gif");
        expect(await storedSettings(own)).toEqual({ gif: false });
    });

    test("does not let an owner of both chats reach one from the other", async () => {
        const owner = createUser();
        const here = await createGroup({ owner, settings: { gif: false } });
        const there = await createGroup({ owner, settings: { gif: false } });
        await sendMessage({ chat: here, from: owner, text: `!toggle ${there.id} gif` });
        expect(await storedSettings(there)).toEqual({ gif: false });
    });

    test("something that is not an id changes nothing", async () => {
        const { owner, own } = await twoChats();
        for (const text of ["!toggle here gif", "!toggle"])
            await sendMessage({ chat: own, from: owner, text });
        expect(actions()).toEqual([]);
        expect(await storedSettings(own)).toEqual({ gif: false });
    });
});
