import { Composer, type Filter, type MiddlewareFn } from "grammy";
import { bangCommands } from "../../core/commands";
import type { GroupTextContext, MyContext, MyGroupContext } from "../../core/context";
import { banUser, muteUser, unbanUser } from "./commands.handlers";
import { gifHandler, stickerHandler } from "./media.handlers";
import { mayBan, mayMute } from "./permissions";
import { isSpamUrlMessage } from "./spam-links.service";
import { textHandler } from "./text.handlers";
import { newChatMemberHandler, userHandler } from "./user.handlers";
import warningButtons from "./warning-buttons.menu";

export interface IModerationDeps {
    /** Runs between the checks of a text, see `textHandler`. It must not send the message further. */
    textReactions: Composer<MyContext>;
}

export function createModerationModule({ textReactions }: IModerationDeps) {
    const reactions: MiddlewareFn<MyContext> = textReactions.middleware();
    const menus = new Composer<MyContext>();
    menus.chatType(["group", "supergroup"]).use(warningButtons);

    const commands = new Composer<MyContext>();
    const groupCommands = commands.chatType(["group", "supergroup"]);
    groupCommands.use(
        bangCommands<MyGroupContext>(mayBan, {
            ban: async (ctx) => {
                await banUser(ctx);
                await ctx.deleteMessage().catch(() => {});
            },
            unban: async (ctx) => unbanUser(ctx),
        }),
    );
    groupCommands.use(
        bangCommands<MyGroupContext>(mayMute, {
            mute: async (ctx) => {
                await muteUser(ctx);
                await ctx.deleteMessage().catch(() => {});
            },
        }),
    );

    /** What every group message goes through. Most handlers do not pass it on: mount after all commands. */
    const messages = new Composer<MyContext>();
    const gm = messages.chatType(["group", "supergroup"]);
    gm.on("message:new_chat_members", async (ctx) => newChatMemberHandler(ctx));

    gm.on(["::url", "edited_message::url"], async (ctx, next) => {
        if (isSpamUrlMessage(ctx)) {
            ctx.deleteMessage().catch(() => {});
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
            if (await textHandler(ctx as GroupTextContext, reactions)) return;
            await userHandler(ctx);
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
