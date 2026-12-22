// Names, titles and message texts are written by strangers. Whatever is in them, the message arrives and
// adds no link of its own.
import { expect, test } from "bun:test";
import {
    botOwner,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    telegram,
} from "../../support/bot";
import { parseFormatted } from "../../support/formatting";

const NASTY = "a_b *c `d [e](tg://evil) ]( <b>&f>";

/** What the reader of the last message in a chat sees. Fails when Telegram refused it. */
function lastReadIn(chatId: number) {
    const { message_id, text } = telegram.lastBotMessage(chatId);
    const { parse_mode } = telegram
        .payloads("sendMessage")
        .findLast((call) => call.chat_id === chatId && call.text === text)!;
    return { message_id, ...parseFormatted(text!, parse_mode) };
}

const stranger = () => createUser({ first_name: NASTY, last_name: "[g", username: "x_y_z" });

test.each(["!owner", "!admins"])("%s shows names and usernames as they are", async (command) => {
    const owner = createUser({ first_name: NASTY, username: "o_w" });
    const group = await createGroup({ owner });
    const here = await createGroup({ owner: createUser(), settings: { cas_check: false } });
    await sendMessage({ chat: here, from: botOwner, text: `${command} ${group.id}` });

    const reply = lastReadIn(here.id);
    expect(reply.text.trim()).toBe(`${NASTY}\n@o_w`);
    expect(reply.links).toEqual([`tg://user?id=${owner.id}`]);
});

test("/md by an author with markup in the name and username adds no link of the name", async () => {
    const user = stranger();
    await sendMessage({ chat: privateChat(user), from: user, text: "/md text" });

    const reply = lastReadIn(user.id);
    expect(reply.text).toContain(`${NASTY} [g (@x_y_z)`);
    expect(new Set(reply.links)).toEqual(new Set([`tg://user?id=${user.id}`]));
});
