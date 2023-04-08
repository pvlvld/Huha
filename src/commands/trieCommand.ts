import { DADDY } from '../consts/const';
import { parseCmdArgs } from '../helpers/parseCmdArgs';
import { trie } from '../trie/trie';
import { Context } from 'grammy';

export function trieCommand(ctx: Context) {
  if (ctx.from?.id !== DADDY) return;
  if (!ctx.msg?.text) return;
  const args = parseCmdArgs(ctx.msg.text);
  if (args.length !== 2) return;

  if (args[0] === 'add') trie.add(args[1]);
  if (args[0] === 'remove') trie.remove(args[1]);
  ctx.reply(`${args[0]}ed ${args[1]}`);
}
