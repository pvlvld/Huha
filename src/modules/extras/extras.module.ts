import { Composer } from "grammy";
import { hasExtraText } from "../../core/commands";
import type { MyContext } from "../../core/context";
import { isOwner } from "../../core/permissions";
import {
    fixKeyboardLayout,
    sendAsMarkdown,
    sendUkrainianTelegramLink,
    showInterfaceLanguage,
} from "./extras.handlers";
import { echo, react, setAdvertisement } from "./owner.handlers";

/** Fun and private commands: the bot moderates without them. */
export function createExtrasModule() {
    const composer = new Composer<MyContext>();
    const privateChats = composer.chatType("private");
    const groups = composer.chatType(["group", "supergroup"]);

    // "kz", "cerf", "kurwa": Ukrainian words typed with the English layout.
    composer.hears(/^((,|<)kz(nm)?|cerf|kur+wa)$/i, fixKeyboardLayout);
    privateChats.hears(/^\/md/, (ctx) => void sendAsMarkdown(ctx));

    groups.command("uatg", async (ctx, next) => {
        const extra = hasExtraText(ctx);
        // With extra text, whether the message stays is up to moderation.
        await sendUkrainianTelegramLink(ctx, !extra);
        if (extra) await next();
    });
    groups.hears(/^!мова$/i, showInterfaceLanguage);

    // The bot owner only: this is the one place that checks it.
    const owner = groups.filter(isOwner);
    owner.hears(/^!hadv/, setAdvertisement);
    owner.hears(/^!r /, react);
    owner.hears(/^!e /, echo);

    return composer;
}
