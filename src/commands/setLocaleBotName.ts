import { Filter, GrammyError } from 'grammy';
import { bot } from '../bot';
import { parseCmdArgs } from '../helpers/parseCmdArgs';
import { MyContext } from '../types/context';
import { DADDY } from '../consts/const';

async function setLocaleBotName(ctx: Filter<MyContext, ':text'>) {
  if (ctx.from?.id !== DADDY) return;

  const args = parseCmdArgs(ctx.msg.text);

  if (args.length !== 2) {
    ctx.reply("Вірний формат: setLocaleBotName ім'я локаль");
  }
  try {
    const status = await bot.api.setMyName(args[0], { language_code: args[1] });

    if (status) ctx.reply("Ім'я успішно оновлено!");
  } catch (e) {
    if (e instanceof GrammyError) {
      ctx.reply(e.description);
    }

    console.error(e);
  }
}

export default setLocaleBotName;
