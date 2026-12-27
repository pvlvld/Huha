import type { HearsContext } from "grammy";
import type { MyContext, MyGroupContext } from "../../core/context";
import { parseCmdArgs } from "../../core/parse-cmd-args";
import { addRuWord, banStickerSet, removeRuWord } from "../moderation";
import { DONE } from "./owner-tools.texts";

/** `!rs <sticker pack link or name>`, until the restart. */
export function banStickerPack(ctx: HearsContext<MyContext>) {
    const [pack] = parseCmdArgs(ctx.txt!);
    if (!pack) return;

    banStickerSet(pack.slice(pack.lastIndexOf("/") + 1).toLocaleLowerCase());
    return ctx.reply(DONE);
}

/** `!t a <word>` adds a Russian word, `!t r <word>` removes one, until the restart. */
export function editRuWords(ctx: HearsContext<MyGroupContext>) {
    const args = parseCmdArgs(ctx.msg.text ?? "");
    if (args.length !== 2) return;

    // Messages are lowercased before the lookup.
    const word = args[1].toLowerCase();
    if (args[0] === "a") addRuWord(word);
    if (args[0] === "r") removeRuWord(word);
    return ctx.reply(DONE);
}
