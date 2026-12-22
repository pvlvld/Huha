import { describe, expect, test } from "bun:test";
import {
    botOwner,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    telegram,
    type IGroup,
} from "../../support/bot";
import { actions, anonymousAdminOf, existingMessage } from "./helpers";

// !id is not in the list: it works only in a private chat, see ownerTools.test.ts.
interface IOwnerCommand {
    name: string;
    /** Text of the command. `target` is the id of another group the bot works in. */
    text: (target: number) => string;
    /** The Telegram method that shows the command was carried out. */
    effect: string;
    worksInPrivateChat?: boolean;
}

const OWNER_COMMANDS: IOwnerCommand[] = [
    { name: "!updates", text: () => "!updates", effect: "sendMessage", worksInPrivateChat: true },
    {
        name: "!leave",
        text: (target) => `!leave ${target}`,
        effect: "leaveChat",
        worksInPrivateChat: true,
    },
    {
        name: "!setLocaleBotName",
        text: () => "!setLocaleBotName Helper uk",
        effect: "setMyName",
        worksInPrivateChat: true,
    },
    { name: "!wipe", text: () => "!wipe", effect: "banChatMember" },
    { name: "!ban", text: () => "!ban", effect: "banChatMember" },
    { name: "!unban", text: () => "!unban", effect: "unbanChatMember" },
    { name: "!del", text: () => "!del", effect: "deleteMessage" },
    { name: "!toggle", text: (target) => `!toggle ${target} gif`, effect: "sendMessage" },
    { name: "!owner", text: (target) => `!owner ${target}`, effect: "sendMessage" },
    { name: "!admins", text: (target) => `!admins ${target}`, effect: "sendMessage" },
    { name: "!chat_info", text: () => "!chat_info", effect: "deleteMessage" },
    { name: "!clean_groups", text: () => "!clean_groups", effect: "sendMessage" },
    { name: "!status", text: () => "!status", effect: "sendMessage" },
    { name: "!ping", text: () => "!ping", effect: "sendMessage" },
    { name: "!hadv", text: () => "!hadv text", effect: "sendMessage" },
    { name: "!t", text: () => "!t a qwertyuiop", effect: "sendMessage" },
    { name: "!r", text: () => "!r 👍", effect: "setMessageReaction" },
    { name: "!e", text: () => "!e hello", effect: "sendMessage" },
    { name: "!hforward", text: (target) => `!hforward ${target}`, effect: "forwardMessage" },
];

/** A group with a message to reply to, and another group to use as the target of a command. */
async function setUp() {
    const chatOwner = createUser();
    const group = await createGroup({ owner: chatOwner, settings: { cas_check: false } });
    const target = await createGroup({ owner: createUser(), settings: { cas_check: false } });
    const reply_to_message = existingMessage({ chat: group, from: createUser(), text: "hello" });
    return { chatOwner, group, target, reply_to_message };
}

describe.each(OWNER_COMMANDS)("$name in an ordinary group", ({ text, effect }) => {
    test("works for the bot owner, who is not a member of the group", async () => {
        const { group, target, reply_to_message } = await setUp();

        await sendMessage({ chat: group, from: botOwner, text: text(target.id), reply_to_message });

        expect(actions()).toContain(effect);
    });

    test("does nothing for the owner of the group or an anonymous admin", async () => {
        const { chatOwner, group, target, reply_to_message } = await setUp();
        const command = { chat: group, text: text(target.id), reply_to_message };

        await sendMessage({ ...command, from: chatOwner });
        await sendMessage({ ...command, ...anonymousAdminOf(group) });

        expect(actions()).toEqual([]);
    });
});

describe("the bot owner in a private chat with the bot", () => {
    const run = async ({ text }: IOwnerCommand) => {
        const chat = privateChat(botOwner);
        const target: IGroup = await createGroup({
            owner: createUser(),
            settings: { cas_check: false },
        });
        const reply_to_message = existingMessage({ chat, from: botOwner, text: "hello" });
        await sendMessage({ chat, from: botOwner, text: text(target.id), reply_to_message });
    };

    test.each(OWNER_COMMANDS.filter((command) => command.worksInPrivateChat))(
        "can use $name",
        async (command) => {
            await run(command);
            expect(actions()).toContain(command.effect);
        },
    );

    test.each(OWNER_COMMANDS.filter((command) => !command.worksInPrivateChat))(
        "gets no answer to $name, a group command",
        async (command) => {
            await run(command);
            expect(actions()).toEqual([]);
        },
    );

    test("other people cannot use the commands that work there", async () => {
        const stranger = createUser();
        const chat = privateChat(stranger);
        const target = await createGroup({ owner: stranger, settings: { cas_check: false } });
        const reply_to_message = existingMessage({ chat, from: stranger, text: "hello" });

        for (const command of OWNER_COMMANDS.filter((c) => c.worksInPrivateChat)) {
            await sendMessage({
                chat,
                from: stranger,
                text: command.text(target.id),
                reply_to_message,
            });
        }

        expect(actions()).toEqual([]);
    });
});

test("the bot owner is not recognized when writing on behalf of a channel", async () => {
    const { group, reply_to_message } = await setUp();
    const channel = { id: -1_002_888_000_001, type: "channel" as const, title: "Owner's channel" };

    await sendMessage({
        chat: group,
        from: botOwner,
        sender_chat: channel,
        text: "!ban",
        reply_to_message,
    });

    expect(telegram.calls("banChatMember")).toEqual([]);
});
