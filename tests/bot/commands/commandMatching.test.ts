import { describe, expect, test } from "bun:test";
import { botOwner, createGroup, createUser, editMessage, privateChat, sendMessage, telegram } from "../../support/bot";
import { actions, deletedIds, existingMessage, privileged, textsTo } from "./helpers";

const newGroup = () => createGroup({ settings: { cas_check: false } });

describe("recognizing a command", () => {
    test("the case of letters does not matter", async () => {
        const group = await newGroup();
        await sendMessage({ chat: group, from: botOwner, text: "!PiNg" });
        expect(textsTo(group)).toContain("Понг 🏓");
    });

    test("a command must be at the start of the message", async () => {
        const group = await newGroup();
        await sendMessage({ chat: group, from: botOwner, text: "try !ping" });
        expect(actions()).toEqual([]);
    });

    // BUG?: the expression built by getCommandRegExp has no word boundary after the command name.
    test("a longer word that starts with a command name runs the command", async () => {
        const command = await sendMessage({
            chat: privileged.group,
            from: privileged.member,
            text: "!delicious food",
        });
        expect(deletedIds()).toEqual([command.message_id]);
    });

    test("a message edited into a command does not run it", async () => {
        const group = await newGroup();
        const message = await sendMessage({ chat: group, from: botOwner, text: "hello" });
        await editMessage(message, { text: "!ping" });
        expect(actions()).toEqual([]);
    });

    test("!e works in the caption of a photo", async () => {
        const group = await newGroup();
        await sendMessage({ chat: group, from: botOwner, caption: "!e hello" });
        expect(textsTo(group)).toEqual(["hello"]);
    });

    test("!ban in a caption bans nobody, but the message is deleted", async () => {
        const { group, moderator } = privileged;
        const message = await sendMessage({ chat: group, from: moderator, caption: "!ban 12345" });
        expect(telegram.calls("banChatMember")).toEqual([]);
        expect(deletedIds()).toEqual([message.message_id]);
    });
});

describe("a message that starts with a command name", () => {
    // BUG?: a matched command never passes the message on to the moderation handlers, not even when its sender may
    // not use the command. Any member can avoid the language check by starting a message with "!t", "!del" and so on.
    test.each(["!t", "!del", "!ban", "!ping", "!leave", "/ru_remove"])(
        "from an ordinary member skips the language check: %s",
        async (prefix) => {
            const group = await newGroup();
            const from = createUser();

            await sendMessage({ chat: group, from, text: `${prefix} это ты` });
            expect(actions()).toEqual([]);

            const plain = await sendMessage({ chat: group, from, text: "это ты" });
            expect(deletedIds()).toEqual([plain.message_id]);
        },
    );

    test("is checked as usual when it starts with !id", async () => {
        const group = await newGroup();
        const message = await sendMessage({ chat: group, from: createUser(), text: "!id это ты" });
        expect(deletedIds()).toEqual([message.message_id]);
    });
});

describe("registered commands that never run", () => {
    // BUG?: it is registered with bot.command("!broadcast"), but Telegram marks only words after "/" as commands.
    test.each(["!broadcast", "/broadcast"])("%s forwards nothing to the groups", async (text) => {
        const group = await newGroup();
        const chat = privateChat(botOwner);
        const reply_to_message = existingMessage({ chat, from: botOwner, text: "news" });
        await sendMessage({ chat, from: botOwner, text, reply_to_message });
        await sendMessage({ chat: group, from: botOwner, text, reply_to_message });
        expect(actions()).toEqual([]);
    });

    // BUG?: bot.hears("!rs") matches only the exact text "!rs", while the command needs an argument.
    test("!rs does not add a sticker pack to the block list", async () => {
        const group = await newGroup();
        await sendMessage({ chat: group, from: botOwner, text: "!rs" });
        await sendMessage({ chat: group, from: botOwner, text: "!rs https://t.me/addstickers/some_test_pack" });

        const sticker = { set_name: "some_test_pack", file_id: "1", file_unique_id: "1", type: "regular" } as any;
        await sendMessage({ chat: group, from: createUser(), sticker });

        expect(actions()).toEqual([]);
    });
});
