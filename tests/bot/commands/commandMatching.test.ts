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

    test.each(["!delicious food", "!pingвін", "!statusreport"])("a longer word is not the command: %s", async (text) => {
        const group = await newGroup();
        await sendMessage({ chat: group, from: botOwner, text });
        expect(actions()).toEqual([]);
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

/** Commands that not everybody may use. `!broadcast` never matches, see below. */
const RESTRICTED = [
    "!updates",
    "!leave",
    "!rs",
    "!setLocaleBotName",
    "/broadcast_admins",
    "/ru_remove",
    "!wipe",
    "!owner",
    "!admins",
    "!chat_info",
    "!del",
    "!clean_groups",
    "!ban",
    "!unban",
    "!mute",
    "!id",
    "!status",
    "!toggle",
    "!ping",
    "!hadv",
    "!t",
    "!r",
    "!e",
    "!hforward",
];

describe("a command from somebody who may not use it is an ordinary message", () => {
    test.each(RESTRICTED)("it is checked for the language: %s", async (command) => {
        const group = await newGroup();
        const message = await sendMessage({ chat: group, from: createUser(), text: `${command} это ты` });
        expect(deletedIds()).toEqual([message.message_id]);
        expect(actions()).not.toContain("banChatMember");
    });

    test.each(RESTRICTED)("it counts for slow mode: %s", async (command) => {
        const group = await createGroup({
            settings: { cas_check: false, slow_mode: true, slow_mode_minutes: 5, slow_mode_notification: false },
        });
        const from = createUser();

        // "!rs" matches only the exact text, "!r" and "!e" only with an argument.
        const text = command === "!rs" ? command : `${command} 1`;

        await sendMessage({ chat: group, from, text });
        const second = await sendMessage({ chat: group, from, text });

        expect(deletedIds()).toEqual([second.message_id]);
    });

    test.each(["!ban", "!unban", "!mute"])("also in the privileged chat: %s", async (command) => {
        const message = await sendMessage({
            chat: privileged.group,
            from: privileged.member,
            text: `${command} это ты`,
        });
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
