import { expect, test } from "bun:test";
import type { Message } from "@grammyjs/types";
import {
    botOwner,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    telegram,
} from "../../support/bot";
import { BLOCKED_STICKER_SET, gif, photo, sticker } from "../updates/content";

/** What the bot owner reads after `!updates`. The command itself is a message too, so it is subtracted. */
async function readCounters() {
    readCounters.asked++;
    await sendMessage({ chat: privateChat(botOwner), from: botOwner, text: "!updates" });
    const { text } = telegram.lastBotMessage(botOwner.id) as Message.TextMessage;
    const [, messages] = /^(\d+) messages in /.exec(text)!;
    const [, deleted] = /(\d+) deleted$/.exec(text)!;
    return { messages: Number(messages) - readCounters.asked, deleted: Number(deleted) };
}
readCounters.asked = 0;

test("the owner's statistics count texts, captions, GIFs and files, but not stickers or bare photos", async () => {
    const group = await createGroup({ owner: createUser(), settings: { cas_check: false } });
    const from = createUser();
    const before = await readCounters();

    await sendMessage({ chat: group, from, text: "ok" });
    await sendMessage({ chat: group, from, ...photo, caption: "ok" });
    await sendMessage({ chat: group, from, ...gif("harmless") });
    await sendMessage({
        chat: group,
        from,
        document: { file_id: "file", file_unique_id: "unique" },
    });
    expect(await readCounters()).toEqual({
        messages: before.messages + 4,
        deleted: before.deleted,
    });

    await sendMessage({ chat: group, from, ...photo });
    await sendMessage({ chat: group, from, ...sticker("friendly_cats") });
    expect(await readCounters()).toEqual({
        messages: before.messages + 4,
        deleted: before.deleted,
    });
});

test("a removed sticker and a removed text count as deleted", async () => {
    const group = await createGroup({
        owner: createUser(),
        settings: { cas_check: false, media_restrict_type: "off" },
    });
    const before = await readCounters();

    await sendMessage({ chat: group, from: createUser(), ...sticker(BLOCKED_STICKER_SET) });
    await sendMessage({ chat: group, from: createUser(), text: "ыыы" });

    expect((await readCounters()).deleted).toBe(before.deleted + 2);
});
