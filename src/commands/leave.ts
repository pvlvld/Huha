import type { MyContext } from "../types/context";
import { bot } from "../bot";
import { DADDY } from "../consts/const";
import { parseCmdArgs } from "../helpers/parseCmdArgs";
import { CHAT_BLACKLIST } from "../handlers/botJoinHandler";

export async function leave(ctx: MyContext) {
  if (ctx.from?.id !== DADDY) return;
  if (!ctx.msg?.text) return;

  const args = parseCmdArgs(ctx.msg.text);
  if (args.length < 1 || isNaN(parseInt(args[0]))) return;

  if (args[1] !== "q") {
    await bot.api
      .sendPhoto(
        args[0],
        "AgACAgIAAxkBAAIEM2TNvLEnY0ug9kSzWkfdblyBJ8qSAAJcyzEbcdVxSjL1AkiIh9rXAQADAgADeAADLwQ",
        {
          caption: "В чаті занадто низький рівень русофобії",
        },
      )
      .catch(() => {});
  }
  if (args[1] === "b") {
    CHAT_BLACKLIST.push(parseInt(args[0]));
  }

  ctx.api.leaveChat(args[0]).catch((err) => {});
}
