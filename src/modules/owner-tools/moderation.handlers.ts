import type { HearsContext } from "grammy";
import type { MyContext, MyGroupContext } from "../../core/context";
import { logger } from "../../core/logger";
import { parseCmdArgs } from "../../core/parse-cmd-args";
import { addRuWord, banStickerSet, removeRuWord } from "../moderation";
import { DONE, NOT_SAVED } from "./owner-tools.texts";

/** `!rs <sticker pack link or name>` */
export async function banStickerPack(ctx: HearsContext<MyContext>) {
    const [pack] = parseCmdArgs(ctx.txt!);
    const name = pack?.slice(pack.lastIndexOf("/") + 1).toLowerCase();
    if (!name || !/^\w+$/.test(name)) return;

    return replyWhenSaved(ctx, banStickerSet(name));
}

/** `!t a <word>` adds a Russian word, `!t r <word>` removes one. */
export async function editRuWords(ctx: HearsContext<MyGroupContext>) {
    const args = parseCmdArgs(ctx.msg.text ?? "");
    if (args.length !== 2) return;

    // Messages are lowercased before the lookup.
    const word = args[1].toLowerCase();
    if (!word) return;
    if (args[0] === "a") return replyWhenSaved(ctx, addRuWord(word));
    if (args[0] === "r") return replyWhenSaved(ctx, removeRuWord(word));
}

async function replyWhenSaved(ctx: MyContext, saving: Promise<void>) {
    try {
        await saving;
    } catch (error) {
        logger.error(error);
        return ctx.reply(NOT_SAVED);
    }
    return ctx.reply(DONE);
}
