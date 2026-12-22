import { expect, test } from "bun:test";
import type { Chat } from "@grammyjs/types";
import { createUser, sendMessage, telegram } from "../../support/bot";
import { stubHttp } from "../../support/network";
import { sentTo } from "./fixtures";

// Welcome texts are hardcoded per chat in src/consts/chatWelcomeMesages.ts. This chat uses both placeholders.
const CHAT_WITH_RULES = -1_001_610_224_897;

test("a new member gets the welcome text with the placeholders filled in", async () => {
    const chat: Chat.SupergroupChat = { id: CHAT_WITH_RULES, type: "supergroup", title: "Book club" };
    telegram.addChat({ info: chat, members: new Map(), memberCount: 5 });
    const newcomer = createUser({ first_name: "Taras", language_code: "uk" });
    stubHttp("https://api.cas.chat/", () => Response.json({ ok: false }));

    const joined = await sendMessage({ chat, from: newcomer, new_chat_members: [newcomer] });

    const [welcome] = sentTo(chat);
    // BUG?: the greeting says "undefined" instead of the name. The full name is added to the sender of the update,
    // and newChatMemberHandler then replaces the sender with the new member, who has no such field.
    // BUG?: the name is an HTML link in a message sent as Markdown, so people see the raw <a href=...> tag.
    expect(welcome).toMatchObject({ parse_mode: "Markdown", reply_to_message_id: joined.message_id });
    const name = `<a href="tg://user?id=${newcomer.id}">undefined</a>`;
    expect(welcome.text).toStartWith(`Привіт, ${name}! Ознайомся з [правилами](`);
    expect(welcome.text).not.toContain("%");
});
