import { describe, expect, test } from "bun:test";
import { Bot, Context } from "grammy";
import { conversations, createConversation } from "@grammyjs/conversations";
import { asBotContext, type MyContext, type MyConversation } from "../../../src/core/context";
import { createUser, sendMessage, settle, telegram, type IMessageInput } from "../../support/bot";
import { chatWith, isDeleted, post, RUSSIAN, sentTo, UKRAINIAN } from "./helpers";

const poll = (text: string) => ({
    poll: {
        id: "1",
        question: UKRAINIAN,
        options: [{ text, voter_count: 0 }],
        total_voter_count: 0,
        is_closed: false,
        is_anonymous: true,
        type: "regular",
        allows_multiple_answers: false,
    },
});
const checklist = (text: string) => ({ checklist: { title: UKRAINIAN, tasks: [{ id: 1, text }] } });
const rich = (text: string) => ({
    rich_message: { blocks: [{ type: "paragraph", text: [{ type: "bold", text }] }] },
});

const content = (fields: object) => fields as Omit<IMessageInput, "chat" | "from">;

describe.each([
    ["poll", poll],
    ["checklist", checklist],
    ["rich message", rich],
])("a Russian %s", (_, make) => {
    test("is deleted and its author warned", async () => {
        const { group, message } = await post(content(make(RUSSIAN)));

        expect(isDeleted(message)).toBe(true);
        expect(sentTo(group)).toHaveLength(1);
        expect(sentTo(group)[0].text).toContain(RUSSIAN);
    });

    test("is left alone when an admin sends it", async () => {
        const admin = createUser();
        const group = await chatWith({}, { admins: [admin] });

        const message = await sendMessage({ chat: group, from: admin, ...content(make(RUSSIAN)) });

        expect(isDeleted(message)).toBe(false);
        expect(sentTo(group)).toHaveLength(0);
    });

    test("is left alone when it is Ukrainian", async () => {
        const { group, message } = await post(content(make(UKRAINIAN)));

        expect(isDeleted(message)).toBe(false);
        expect(sentTo(group)).toHaveLength(0);
    });
});

test("a Russian poll is punished like a text, not like media", async () => {
    const { group } = await post(content(poll(RUSSIAN)), {
        ru_restrict_type: "mute",
        media_restrict_type: "off",
    });

    expect(telegram.payloads("restrictChatMember")[0]).toMatchObject({ chat_id: group.id });
});

test("ctx.txt works inside a conversation, which builds its own contexts", async () => {
    const seen: (string | undefined)[] = [];
    const bot = new Bot<MyContext>("1:TOKEN", {
        botInfo: { id: 1, is_bot: true, first_name: "B", username: "b" } as never,
    });
    bot.use(conversations<MyContext, MyContext>({ plugins: [asBotContext] }));
    bot.use(
        createConversation(async function read(conversation: MyConversation, ctx: MyContext) {
            seen.push(ctx.txt);
            seen.push((await conversation.wait()).txt);
        }),
    );
    bot.use((ctx) => ctx.conversation.enter("read"));
    const chat = { id: 5, type: "private", first_name: "A" };
    const from = createUser();
    const send = (message_id: number, fields: object) =>
        bot.handleUpdate({
            update_id: message_id,
            message: { message_id, date: 0, chat, from, ...fields },
        } as never);

    await send(1, poll("перший"));
    await send(2, { text: "другий" });
    await settle();

    expect(seen.at(-2)).toContain("перший");
    expect(seen.at(-1)).toBe("другий");
    expect(new Context({ update_id: 1 }, bot.api, bot.botInfo)).not.toHaveProperty("txt");
});
