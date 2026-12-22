import { describe, expect, setSystemTime, test } from "bun:test";
import {
    administrator,
    botOwner,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    storedSettings,
    telegram,
    type IGroup,
} from "../../support/bot";
import { actions, deletedIds, existingMessage, textsTo } from "./helpers";

// Who may run these commands is covered in ownerOnly.test.ts. Here the bot owner runs all of them.

const newGroup = () => createGroup({ owner: createUser(), settings: { cas_check: false } });
const run = (chat: IGroup, text: string, fields: object = {}) =>
    sendMessage({ chat, from: botOwner, text, ...fields });

describe("!hforward", () => {
    test("forwards the replied message to the given chat without an answer", async () => {
        const [group, target] = [await newGroup(), await newGroup()];
        const original = existingMessage({ chat: group, from: createUser(), text: "news" });

        await run(group, `!hforward ${target.id}`, { reply_to_message: original });

        expect(telegram.payloads("forwardMessage")).toEqual([
            { chat_id: String(target.id), from_chat_id: group.id, message_id: original.message_id },
        ]);
        expect(textsTo(group)).toEqual([]);
    });

    test("asks for a reply and for a chat id", async () => {
        const group = await newGroup();
        const original = existingMessage({ chat: group, from: createUser(), text: "news" });
        await run(group, "!hforward 123");
        await run(group, "!hforward", { reply_to_message: original });
        expect(textsTo(group)).toEqual([
            "Reply to a message to forward it.",
            "Usage: !hforward <chat_id>",
        ]);
        expect(telegram.calls("forwardMessage")).toEqual([]);
    });

    test("shows the error when Telegram refuses", async () => {
        const group = await newGroup();
        const original = existingMessage({ chat: group, from: createUser(), text: "news" });
        await run(group, "!hforward -100123", { reply_to_message: original });
        expect(textsTo(group)).toEqual([
            expect.stringMatching(/^Forward failed: .*chat not found/),
        ]);
    });
});

test("there is no broadcast: the bot forwards nothing", async () => {
    await createGroup({ owner: createUser(), settings: { gif: false } });
    const chat = privateChat(botOwner);
    const reply_to_message = existingMessage({ chat, from: botOwner, text: "news" });
    for (const text of ["/broadcast", "/broadcast_admins", "!broadcast"]) {
        await sendMessage({ chat, from: botOwner, text, reply_to_message });
    }
    expect(actions()).toEqual([]);
});

describe("!e", () => {
    test("replaces the command with its text, as an answer to the replied message", async () => {
        const group = await newGroup();
        const original = existingMessage({ chat: group, from: createUser(), text: "hello" });
        const command = await run(group, "!e good  morning", { reply_to_message: original });
        expect(deletedIds()).toEqual([command.message_id]);
        expect(telegram.payloads("sendMessage")).toMatchObject([
            {
                chat_id: group.id,
                text: "good  morning",
                reply_parameters: { message_id: original.message_id },
            },
        ]);
    });

    test("speaks even when the command cannot be deleted", async () => {
        const group = await newGroup();
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message can't be deleted",
        });
        await run(group, "!e hello");
        expect(textsTo(group)).toEqual(["hello"]);
    });
});

describe("!r", () => {
    test("puts a reaction on the replied message and deletes the command", async () => {
        const group = await newGroup();
        const original = existingMessage({ chat: group, from: createUser(), text: "hello" });
        const command = await run(group, "!r 👍 please", { reply_to_message: original });
        expect(telegram.payloads("setMessageReaction")).toEqual([
            {
                chat_id: group.id,
                message_id: original.message_id,
                reaction: [{ type: "emoji", emoji: "👍" }],
            },
        ]);
        expect(deletedIds()).toEqual([command.message_id]);
    });

    test("a reaction Telegram does not allow is not reported in the chat", async () => {
        const group = await newGroup();
        const original = existingMessage({ chat: group, from: createUser(), text: "hello" });
        telegram.fail("setMessageReaction", {
            code: 400,
            description: "Bad Request: REACTION_INVALID",
        });
        await run(group, "!r x", { reply_to_message: original });
        expect(actions().sort()).toEqual(["deleteMessage", "setMessageReaction"]);
    });

    test("only deletes the command when there is no reply", async () => {
        const group = await newGroup();
        await run(group, "!r 👍");
        expect(actions()).toEqual(["deleteMessage"]);
    });
});

describe("!id", () => {
    const chat = privateChat(botOwner);
    const ask = (fields: object = {}) =>
        sendMessage({ chat, from: botOwner, text: "!id", ...fields });

    test("in a private chat shows the ids of the chat, the sender and the replied user", async () => {
        const author = createUser();
        await ask();
        await ask({ reply_to_message: existingMessage({ chat, from: author, text: "hello" }) });

        const [plain, reply] = textsTo(chat);
        expect(plain.trim()).toBe(`chat id: ${chat.id}\nuser id: ${botOwner.id}`);
        expect(reply.trim()).toBe(
            `chat id: ${chat.id}\nuser id: ${botOwner.id}\nreply to user id: ${author.id}`,
        );
    });

    test("in a group it shows the id of the group", async () => {
        const group = await newGroup();
        await run(group, "!id");
        expect(textsTo(group).map((text) => text.trim())).toEqual([
            `chat id: ${group.id}\nuser id: ${botOwner.id}`,
        ]);
    });

    test("other people get no answer", async () => {
        const stranger = createUser();
        await sendMessage({ chat: privateChat(stranger), from: stranger, text: "!id" });
        expect(actions()).toEqual([]);
    });

    test("shows the unique id of a replied GIF", async () => {
        const animation = { file_id: "long", file_unique_id: "gif-7" } as never;
        await ask({ reply_to_message: existingMessage({ chat, from: botOwner, animation }) });
        expect(textsTo(chat)).toEqual([expect.stringContaining("gif uid: gif-7")]);
    });

    test("shows the file id of a replied photo", async () => {
        const photo = [{ file_id: "photo-7", file_unique_id: "7", width: 1, height: 1 }];
        await ask({ reply_to_message: existingMessage({ chat, from: botOwner, photo }) });
        expect(textsTo(chat)).toEqual([expect.stringContaining("photo id: photo-7")]);
    });
});

describe("!owner and !admins", () => {
    test("!owner links to the owner of another chat", async () => {
        const group = await newGroup();
        const owner = createUser({
            first_name: "Taras",
            last_name: "Test",
            username: "taras_test",
        });
        const other = await createGroup({
            owner,
            admins: [createUser()],
            settings: { gif: false },
        });
        await run(group, `!owner ${other.id}`);
        expect(telegram.payloads("sendMessage")).toEqual([
            {
                chat_id: group.id,
                text: `<a href="tg://user?id=${owner.id}">Taras Test</a>\n@taras_test`,
                parse_mode: "HTML",
            },
        ]);
    });

    test("!admins lists the owner and the admins with moderator rights", async () => {
        const group = await newGroup();
        const owner = createUser({ first_name: "Taras", username: "taras_test" });
        const moderator = createUser({ first_name: "Ivan", username: "ivan_test" });
        const limited = administrator(createUser({ first_name: "Petro" }), {
            can_delete_messages: false,
        });
        const other = await createGroup({
            owner,
            admins: [moderator, limited],
            settings: { gif: false },
        });

        await run(group, `!admins ${other.id}`);

        const [text, ...rest] = textsTo(group);
        expect(rest).toEqual([]);
        expect(text).toContain(`<a href="tg://user?id=${owner.id}">Taras</a>\n@taras_test`);
        expect(text).toContain(`<a href="tg://user?id=${moderator.id}">Ivan</a>\n@ivan_test`);
        expect(text).not.toContain("Petro");
    });

    test("a person without a username is shown with a dash", async () => {
        const group = await newGroup();
        const other = await newGroup();
        await run(group, `!owner ${other.id}`);
        await run(group, `!admins ${other.id}`);
        expect(textsTo(group)).toEqual([
            expect.stringMatching(/\n@-$/),
            expect.stringMatching(/\n@-$/),
        ]);
    });

    test("both stay silent when nobody fits", async () => {
        const group = await newGroup();
        const other = await createGroup({
            admins: [administrator(createUser(), { can_delete_messages: false })],
            settings: { gif: false },
        });
        await run(group, `!owner ${other.id}`);
        await run(group, `!admins ${other.id}`);
        expect(actions()).toEqual([]);
    });
});

test.each(["!owner", "!admins", "!owner here"])(
    "%p names no chat and gets no answer",
    async (text) => {
        await run(await newGroup(), text);
        expect(actions()).toEqual([]);
    },
);

describe("!leave", () => {
    test("says why and leaves the chat", async () => {
        const [group, target] = [await newGroup(), await newGroup()];
        await run(group, `!leave ${target.id}`);
        expect(telegram.payloads("sendPhoto")).toMatchObject([
            { chat_id: String(target.id), caption: "В чаті занадто низький рівень русофобії" },
        ]);
        expect(actions()).toEqual(["sendPhoto", "leaveChat"]);
        expect(telegram.payloads("leaveChat")).toEqual([{ chat_id: String(target.id) }]);
    });

    test("says it in words when Telegram refuses the photo", async () => {
        const [group, target] = [await newGroup(), await newGroup()];
        // A file id works only for the bot that received it.
        telegram.fail("sendPhoto", {
            code: 400,
            description: "Bad Request: wrong file identifier",
        });
        await run(group, `!leave ${target.id}`);
        expect(telegram.payloads("sendMessage")).toMatchObject([
            { chat_id: String(target.id), text: "В чаті занадто низький рівень русофобії" },
        ]);
        expect(telegram.payloads("leaveChat")).toEqual([{ chat_id: String(target.id) }]);
    });

    test("leaves quietly with the q flag", async () => {
        const [group, target] = [await newGroup(), await newGroup()];
        await run(group, `!leave ${target.id} q`);
        expect(actions()).toEqual(["leaveChat"]);
    });

    test("leaves even when the bot cannot write to the chat", async () => {
        const [group, target] = [await newGroup(), await newGroup()];
        telegram.fail("sendPhoto", {
            code: 403,
            description: "Forbidden: bot can't send messages",
        });
        await run(group, `!leave ${target.id}`);
        expect(telegram.calls("leaveChat")).toHaveLength(1);
    });

    test.each(["!leave", "!leave now"])("%p, without a chat id, does nothing", async (text) => {
        await run(await newGroup(), text);
        expect(actions()).toEqual([]);
    });
});

describe("!setLocaleBotName", () => {
    test("sets the name of the bot for one language", async () => {
        const group = await newGroup();
        await run(group, "!setLocaleBotName Помічник чату uk");
        expect(telegram.payloads("setMyName")).toEqual([
            { name: "Помічник чату", language_code: "uk" },
        ]);
        expect(textsTo(group)).toEqual(["Ім'я успішно оновлено на: Помічник чату"]);
    });

    test("explains the format when the name or the language is missing", async () => {
        const group = await newGroup();
        await run(group, "!setLocaleBotName Помічник");
        expect(telegram.calls("setMyName")).toEqual([]);
        expect(textsTo(group)).toEqual([expect.stringContaining("Вірний формат")]);
    });

    test("shows the error when Telegram refuses", async () => {
        const group = await newGroup();
        telegram.fail("setMyName", {
            code: 400,
            description: "Bad Request: language code is invalid",
        });
        await run(group, "!setLocaleBotName Помічник xx");
        expect(textsTo(group)).toEqual(["Bad Request: language code is invalid"]);
    });

    test.each([
        ["The Garden Helper", "en"], // "en" is inside the name
        ["Helper", "et"], // "et" is inside the command itself
    ])("keeps the whole name %p when the text %p occurs earlier", async (name, language_code) => {
        await run(await newGroup(), `!setLocaleBotName ${name} ${language_code}`);
        expect(telegram.payloads("setMyName")).toEqual([{ name, language_code }]);
    });
});

describe("!t, the list of Russian words", () => {
    const write = (group: IGroup, text: string) =>
        sendMessage({ chat: group, from: createUser(), text });

    test("an added word gets messages deleted, and a removed one does not", async () => {
        const group = await newGroup();
        await write(group, "бубубуська");
        expect(deletedIds()).toEqual([]);

        await run(group, "!t a бубубуська");
        const message = await write(group, "Бубубуська");
        expect(deletedIds()).toEqual([message.message_id]);

        telegram.clearCalls();
        await run(group, "!t r бубубуська");
        await write(group, "бубубуська");
        expect(deletedIds()).toEqual([]);
    });

    test("a word added with a capital letter works, and can be removed in any case", async () => {
        const group = await newGroup();
        await run(group, "!t a Гугугуська");
        expect(textsTo(group)).toHaveLength(1);
        const message = await write(group, "гугугуська");
        expect(deletedIds()).toEqual([message.message_id]);

        telegram.clearCalls();
        await run(group, "!t r ГУГУГУСЬКА");
        await write(group, "гугугуська");
        expect(deletedIds()).toEqual([]);
    });

    test.each(["!t", "!t a", "!t a two words"])(
        "%p has the wrong number of arguments and gets no answer",
        async (text) => {
            await run(await newGroup(), text);
            expect(actions()).toEqual([]);
        },
    );
});

describe("statistics", () => {
    test("!status counts checked messages, and !status reset starts from zero", async () => {
        const group = await newGroup();
        await run(group, "!status reset");
        await sendMessage({ chat: group, from: createUser(), text: "добрий день" });
        const command = await run(group, "!status");
        await run(group, "!status RESET");
        await run(group, "!status");

        const [reset, afterMessage, , afterReset] = textsTo(group);
        expect(reset).toBe("metrics reset");
        expect(afterMessage).toContain("ru detection, last 1 of 1 msgs");
        expect(afterReset).toContain("ru detection, last 0 of 0 msgs");
        expect(telegram.payloads("sendMessage")[1].reply_parameters).toEqual({
            message_id: command.message_id,
        });
    });

    test("!updates counts today's messages and those deleted for Russian", async () => {
        setSystemTime(new Date().setHours(12, 0, 0, 0));
        const group = await newGroup();
        const read = async () => {
            telegram.clearCalls();
            const command = await run(group, "!updates");
            expect(deletedIds()).toEqual([command.message_id]);
            const [, total, average, deleted] =
                /^(\d+) messages in 12\.00h\navg ([\d.]+) per hour\n(\d+) deleted$/.exec(
                    textsTo(group)[0],
                )!;
            return { total: Number(total), average, deleted: Number(deleted) };
        };

        const before = await read();
        await sendMessage({ chat: group, from: createUser(), text: "добрий день" });
        await sendMessage({ chat: group, from: createUser(), caption: "это ты" });
        const after = await read();

        expect(after.total - before.total).toBe(3); // the command is a message too
        expect(after.deleted - before.deleted).toBe(1);
        expect(after.average).toBe((after.total / 12).toFixed(2));
    });

    test("!ping answers twice: at once, then with the time it took", async () => {
        const group = await newGroup();
        await run(group, "!ping");
        expect(textsTo(group)).toEqual(["Понг 🏓", expect.stringMatching(/^Пінг: \d+$/)]);
    });
});

test("!chat_info removes the command and prints the details only to the server log", async () => {
    const group = await newGroup();
    const command = await run(group, "!chat_info");
    expect(actions()).toEqual(["deleteMessage"]);
    expect(deletedIds()).toEqual([command.message_id]);
});

test("a command that !chat_info cannot delete changes no settings", async () => {
    const group = await createGroup({ owner: createUser(), settings: { cas_check: false } });
    telegram.fail("deleteMessage", {
        code: 400,
        description: "Bad Request: message can't be deleted",
    });

    await sendMessage({ chat: group, from: botOwner, text: "!chat_info" });

    expect(await storedSettings(group)).not.toHaveProperty("ru_remove");
});
