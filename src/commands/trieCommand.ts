import { DADDY } from "../consts/const";
import { parseCmdArgs } from "../helpers/parseCmdArgs";
import { ruWords } from "../trie/ruWords";
import { Context } from "grammy";

export function trieCommand(ctx: Context) {
    if (ctx.from?.id !== DADDY) return;
    if (!ctx.msg?.text) return;
    const args = parseCmdArgs(ctx.msg.text);
    if (args.length !== 2) return;

    // Messages are lowercased before the lookup.
    const word = args[1].toLowerCase();
    if (args[0] === "a") ruWords.add(word);
    if (args[0] === "r") ruWords.delete(word);
    ctx.reply(`😉🤙🏻💅🏻💅🏻💅🏻`);
}
