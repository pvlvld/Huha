import { Composer } from "grammy";
import config from "../../config";
import type { MyContext } from "../../core/context";
import { prepareStringForMarkdown } from "../../core/prepareStringForMarkdown";
import { adminUpdateHandler } from "./adminUpdateHandler";
import { botJoinHandler } from "./botJoinHandler";
import { botLeaveHandler } from "./botLeaveHandler";
import { botPermissionHandler } from "./botPermissionHandler";
import botUpdateHandler from "./botUpdateHandler";
import { chatTitleUpdateHandler } from "./chatTitleUpdateHandler";
import { getChatOwner } from "./getChatAdmins";

export function createChatsModule() {
    /** Has to see a new title before anything that may swallow the service message. */
    const titles = new Composer<MyContext>();
    titles.on(":new_chat_title", chatTitleUpdateHandler);

    /** The bot's and the admins' membership in groups. */
    const membership = new Composer<MyContext>();
    const gm = membership.chatType(["group", "supergroup"]);
    gm.on(":left_chat_member:me", async (ctx) => {
        botLeaveHandler(ctx.api, BigInt(ctx.chat.id));
    });

    gm.on("my_chat_member", (ctx) => {
        botUpdateHandler(ctx.api, ctx.myChatMember);
    });

    gm.on(":new_chat_members:me", async (ctx) => {
        //@ts-expect-error // temp, grammy bug
        if (ctx.chatMember?.new_chat_member.status === "left") return;
        // The bot may not be allowed to write here; the chat still has to be registered and reported.
        await ctx.reply("Слава Україні!").catch(() => {});
        await ctx
            .reply(
                `За замовчуванням адміністратори чату ігноруються, змінити це та інші налаштування можна в [діалозі з ботом.](tg://resolve?domain=${ctx.me.username})`,
                { parse_mode: "Markdown" },
            )
            .catch(() => {});
        botJoinHandler(ctx.api, ctx.chat);

        setTimeout(async () => {
            const BOT_INFO = await botPermissionHandler(ctx.api, ctx.me.id, ctx.chat);
            const CHAT_OWNER = await getChatOwner(ctx.api, BigInt(ctx.chat.id));

            ctx.api.sendMessage(
                config.DADDY,
                prepareStringForMarkdown(
                    `
        New Chat:

        Title: ${ctx.chat.title}
        @${(ctx.chat.type !== "group" && ctx.chat.username) || "-"}
        ID: ${ctx.chat.id}


        Owner:
        Name: ${CHAT_OWNER ? `[${CHAT_OWNER.name}](tg://user?id=${CHAT_OWNER.id})` : "-"}
        Tag: @${CHAT_OWNER?.username || "-"}
      
      Status: ${BOT_INFO.status || "-"}
      Can delMsg: ${BOT_INFO.status == "administrator" ? BOT_INFO.can_delete_messages : "-"}`,
                ),
                {
                    parse_mode: "Markdown",
                },
            );
        }, 10000);
    });

    gm.on("chat_member", async (ctx) => adminUpdateHandler(ctx.api, ctx.chatMember));

    return { titles, membership };
}
