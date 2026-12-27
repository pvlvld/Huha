import { describe, expect, spyOn, test } from "bun:test";
import {
    botOwner,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    telegram,
    type IGroup,
} from "../../support/bot";
import { actions, deletedIds, existingMessage, textsTo } from "./helpers";
import { savedLines } from "../../support/savedLines";

// Who may run these commands is covered in ownerOnly.test.ts. Here the bot owner runs all of them.

const newGroup = () => createGroup({ owner: createUser(), settings: { cas_check: false } });
const run = (chat: IGroup, text: string, fields: object = {}) =>
    sendMessage({ chat, from: botOwner, text, ...fields });

test("there is no broadcast: the bot forwards nothing", async () => {
    await createGroup({ owner: createUser(), settings: { gif: false } });
    const chat = privateChat(botOwner);
    const reply_to_message = existingMessage({ chat, from: botOwner, text: "news" });
    for (const text of ["/broadcast", "/broadcast_admins", "!broadcast"]) {
        await sendMessage({ chat, from: botOwner, text, reply_to_message });
    }
    expect(actions()).toEqual([]);
});

describe("!echo", () => {
    test("replaces the command with its text, as an answer to the replied message", async () => {
        const group = await newGroup();
        const original = existingMessage({ chat: group, from: createUser(), text: "hello" });
        const command = await run(group, "!echo good  morning", { reply_to_message: original });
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
        await run(group, "!echo hello");
        expect(textsTo(group)).toEqual(["hello"]);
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

    test("both changes are saved to the file, but not what changes nothing", async () => {
        const group = await newGroup();
        for (const text of [
            "!t a Дудудуська",
            "!t a дудудуська",
            "!t r дудудуська",
            "!t r дудудуська",
        ])
            await run(group, text);
        expect(savedLines).toEqual([
            ["./data/ru_words.txt", "дудудуська", "add"],
            ["./data/ru_words.txt", "дудудуська", "remove"],
        ]);
    });

    test("a word that could not be saved is not added, and the owner is told", async () => {
        const group = await newGroup();
        const push = spyOn(savedLines, "push").mockImplementation(() => {
            throw new Error("EACCES");
        });
        await run(group, "!t a жужужуська");
        push.mockRestore();
        await write(group, "жужужуська");

        expect(textsTo(group)).toEqual(["Не вдалося зберегти у файл, нічого не змінено."]);
        expect(deletedIds()).toEqual([]);
    });

    test.each(["!t", "!t a", "!t a two words", "!t x слово"])(
        "%p is not a valid edit and gets no answer",
        async (text) => {
            await run(await newGroup(), text);
            expect(actions()).toEqual([]);
        },
    );
});

test.each(["!rs", "!rs https://t.me/addstickers/", "!rs a#b"])(
    "%p names no sticker pack: nothing is saved",
    async (text) => {
        await run(await newGroup(), text);
        expect(actions()).toEqual([]);
        expect(savedLines).toEqual([]);
    },
);
