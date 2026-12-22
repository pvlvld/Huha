import { expect, test } from "bun:test";
import type { Chat } from "@grammyjs/types";
import { createUser, sendMessage, telegram } from "../../support/bot";
import { stubHttp } from "../../support/network";
import { WELCOME_CHAT_ID } from "../../support/env";
import { sentTo } from "./fixtures";

// Welcome texts come per chat from WELCOME_MESSAGES, see tests/support/env.ts.

test("a new member gets the welcome text with the name filled in", async () => {
    const chat: Chat.SupergroupChat = { id: WELCOME_CHAT_ID, type: "supergroup", title: "Book club" };
    telegram.addChat({ info: chat, members: new Map(), memberCount: 5 });
    const newcomer = createUser({ first_name: "Taras", language_code: "uk" });
    stubHttp("https://api.cas.chat/", () => Response.json({ ok: false }));

    const joined = await sendMessage({ chat, from: newcomer, new_chat_members: [newcomer] });

    const [welcome] = sentTo(chat);
    expect(welcome).toMatchObject({ parse_mode: "HTML", reply_to_message_id: joined.message_id });
    const name = `<a href="tg://user?id=${newcomer.id}">Taras</a>`;
    expect(welcome.text).toBe(`${name}, read the <a href="https://example.com/rules">rules</a>.`);
});
