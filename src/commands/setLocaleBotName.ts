import { Filter, GrammyError } from "grammy";
import { bot } from "../bot";
import { MyContext } from "../types/context";
import { DADDY } from "../consts/const";
import { LanguageCode } from "@grammyjs/types";

async function setLocaleBotName(ctx: Filter<MyContext, ":text">) {
  if (ctx.from?.id !== DADDY) return;

  const cmd_text = ctx.msg.text;
  const cmd_arr = cmd_text.split(" ");
  const lang_code = cmd_arr.at(-1);

  if (cmd_arr.length < 3) {
    ctx.reply("Вірний формат: setLocaleBotName ім'я локаль");
    return;
  }

  const new_name = cmd_text.slice(
    //@ts-expect-error
    cmd_arr.at(0).length + 1,
    //@ts-expect-error
    cmd_text.indexOf(lang_code) - 1
  );

  try {
    const status = await bot.api.setMyName(new_name, {
      language_code: lang_code as LanguageCode,
    });

    if (status) ctx.reply(`Ім'я успішно оновлено на: ${new_name}`);
  } catch (e) {
    if (e instanceof GrammyError) {
      ctx.reply(e.description);
    }

    console.error(e);
  }
}

export default setLocaleBotName;
