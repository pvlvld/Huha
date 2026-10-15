import { DADDY } from "../consts/const";
import { parseCmdArgs } from "../helpers/parseCmdArgs";
import { ruWords } from "../trie/ruWords";
import { Context } from "grammy";

export function trieCommand(ctx: Context) {
  if (ctx.from?.id !== DADDY) return;
  if (!ctx.msg?.text) return;
  const args = parseCmdArgs(ctx.msg.text);
  if (args.length !== 2) return;

  if (args[0] === "a") ruWords.add(args[1]);
  if (args[0] === "r") ruWords.delete(args[1]);
  ctx.reply(`😉🤙🏻💅🏻💅🏻💅🏻`);
}
