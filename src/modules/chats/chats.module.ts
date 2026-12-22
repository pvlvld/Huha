import { Composer } from "grammy";
import type { MyContext } from "../../core/context";
import {
    onBotAdded,
    onBotLeft,
    onBotRightsChanged,
    onMemberChanged,
    onTitleChanged,
} from "./chats.handlers";

export function createChatsModule() {
    /** Has to see a new title before anything that may swallow the service message. */
    const titles = new Composer<MyContext>();
    titles.on(":new_chat_title", onTitleChanged);

    /** The bot's and the admins' membership in groups. */
    const membership = new Composer<MyContext>();
    const gm = membership.chatType(["group", "supergroup"]);
    // The braces without `await` or `return` keep these from holding up the next update.
    gm.on(":left_chat_member:me", (ctx) => {
        onBotLeft(ctx.api, BigInt(ctx.chat.id));
    });
    gm.on("my_chat_member", (ctx) => {
        onBotRightsChanged(ctx.api, ctx.myChatMember);
    });
    gm.on(":new_chat_members:me", onBotAdded);
    gm.on("chat_member", (ctx) => onMemberChanged(ctx.api, ctx.chatMember));

    return { titles, membership };
}
