import { Composer } from "grammy";
import { hasExtraText } from "../../core/commands";
import type { MyContext } from "../../core/context";
import {
    fixKeyboardLayout,
    sendUkrainianTelegramLink,
    showInterfaceLanguage,
} from "./extras.handlers";

/** Fun and private commands: the bot moderates without them. */
export function createExtrasModule() {
    const composer = new Composer<MyContext>();
    const groups = composer.chatType(["group", "supergroup"]);

    // "kz", "cerf", "kurwa": Ukrainian words typed with the English layout.
    composer.hears(/^((,|<)kz(nm)?|cerf|kur+wa)$/i, fixKeyboardLayout);

    groups.command("uatg", async (ctx, next) => {
        const extra = hasExtraText(ctx);
        // With extra text, whether the message stays is up to moderation.
        await sendUkrainianTelegramLink(ctx, !extra);
        if (extra) await next();
    });
    groups.hears(/^!мова$/i, showInterfaceLanguage);

    return composer;
}
