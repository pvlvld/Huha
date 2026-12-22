import { Composer, type Filter } from "grammy";
import { bangCommands } from "../../core/commands";
import type { GroupTextContext, MyContext, MyGroupContext } from "../../core/context";
import { banUser, parseTargetId } from "./banUser";
import { gifHandler } from "./gifHandler";
import { muteUser } from "./muteUser";
import { newChatMemberHandler } from "./newChatMemberHandler";
import { mayBan, mayMute } from "./permissions";
import reply_moderation_menu from "./reply-moderation";
import { stickerHandler } from "./stickerHandler";
import { textHandler } from "./textHandler";
import { userHandler } from "./userHandler";

export function createModerationModule() {
    const menus = new Composer<MyContext>();
    menus.chatType(["group", "supergroup"]).use(reply_moderation_menu);

    const commands = new Composer<MyContext>();
    const groupCommands = commands.chatType(["group", "supergroup"]);
    groupCommands.use(
        bangCommands<MyGroupContext>(mayBan, {
            ban: async (ctx) => {
                await banUser(ctx);
                ctx.deleteMessage();
            },
            unban: async (ctx) => {
                const targetId = parseTargetId(ctx.txt!, ctx.msg);
                if (!targetId) return;
                // Without `only_if_banned` Telegram removes a member who is not banned.
                const unban =
                    targetId < 0
                        ? ctx.unbanChatSenderChat(targetId)
                        : ctx.unbanChatMember(targetId, { only_if_banned: true });
                unban.catch((e) => {});
                ctx.deleteMessage();
            },
        }),
    );
    groupCommands.use(
        bangCommands<MyGroupContext>(mayMute, {
            mute: async (ctx) => {
                await muteUser(ctx);
                ctx.deleteMessage();
            },
        }),
    );

    /** What every group message goes through. Most handlers do not pass it on: mount after all commands. */
    const messages = new Composer<MyContext>();
    const gm = messages.chatType(["group", "supergroup"]);
    gm.on("message:new_chat_members", async (ctx) => newChatMemberHandler(ctx));

    gm.on(["::url", "edited_message::url"], async (ctx, next) => {
        if (ctx.txt?.includes("opensea.io/collection/trumpbased/overview")) {
            ctx.deleteMessage().catch((e) => {});
            return;
        }
        await next();
    });

    // Text, caption, poll, checklist or rich message: whatever has words in it is moderated.
    gm.on(["message", "edited_message"]).filter(
        (ctx) => ctx.txt !== undefined,
        async (ctx) => {
            // A captioned GIF never reaches the ":animation" handler below.
            if (ctx.msg.animation && (await gifHandler(ctx as Filter<typeof ctx, ":animation">)))
                return;
            if (await textHandler(ctx as GroupTextContext)) return;
            userHandler(ctx);
        },
    );

    gm.on(":sticker", async (ctx) => {
        if (await stickerHandler(ctx)) return;
        await userHandler(ctx);
    });

    gm.on(":animation", async (ctx) => {
        if (await gifHandler(ctx)) return;
        await userHandler(ctx);
    });

    gm.on("message", async (ctx) => {
        await userHandler(ctx);
    });

    return { menus, commands, messages };
}
