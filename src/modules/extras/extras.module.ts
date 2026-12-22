import { Composer } from "grammy";
import { hasExtraText } from "../../core/commands";
import type { MyContext } from "../../core/context";
import Escape from "../../core/escape";
import getUserNameLink from "../../core/getUsernameLink";
import { getMessageText } from "../../core/messageText";
import { isOwner } from "../../core/permissions";
import { adv_set_command } from "./adv";
import { echo } from "./echo";
import { getUkrainianTelegramLang } from "./getUaTelegramLang";
import { getUserLang_cmd } from "./getUserLang";
import { react } from "./react";
import { textToMarkdown } from "./toMarkdown";
import { ukrainianFromEnglishKeyboard } from "./ukrainianFromEnglishKeyboard";

export function createExtrasModule() {
    const composer = new Composer<MyContext>();
    const pm = composer.chatType("private");
    const gm = composer.chatType(["group", "supergroup"]);

    composer.hears(/^((,|<)kz(nm)?|cerf|kur+wa)$/i, (ctx) => {
        if (ctx.msg.reply_to_message?.from) {
            const text = getMessageText(ctx.msg.reply_to_message);
            if (!text) return;
            ctx.reply(
                `${getUserNameLink.html(
                    ctx.msg.reply_to_message.from.first_name,
                    ctx.msg.reply_to_message.from?.username,
                    ctx.msg.reply_to_message.from.id,
                )} намагався сказати:\n"${Escape.html(ukrainianFromEnglishKeyboard(text))}"`,
                {
                    parse_mode: "HTML",
                    reply_parameters: {
                        message_id: ctx.msg.reply_to_message.message_id,
                    },
                    disable_notification: true,
                    link_preview_options: {
                        is_disabled: true,
                    },
                },
            );
        }
    });

    pm.hears(/^\/md/, async (ctx) => {
        textToMarkdown(ctx);
    });

    gm.command("uatg", async (ctx, next) => {
        const extra = hasExtraText(ctx);
        // With extra text, whether the message stays is up to moderation.
        await getUkrainianTelegramLang(ctx, !extra);
        if (extra) await next();
    });

    gm.hears(/^!мова$/i, async (ctx) => await getUserLang_cmd(ctx));

    gm.hears(/^!hadv/).filter(isOwner, async (ctx) => adv_set_command(ctx));

    //@ts-expect-error
    gm.hears(/^!r /).filter(isOwner, async (ctx) => react(ctx));

    gm.hears(/^!e /).filter(isOwner, async (ctx) => echo(ctx));

    return composer;
}
