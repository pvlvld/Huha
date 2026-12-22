import { Filter, GrammyError } from "grammy";
import { logger } from "../../core/logger";
import { MyContext } from "../../core/context";
import config from "../../config";
import { LanguageCode } from "@grammyjs/types";

async function setLocaleBotName(ctx: Filter<MyContext, ":text">) {
    if (ctx.from?.id !== config.DADDY) return;

    const cmd_text = ctx.msg.text;
    const cmd_arr = cmd_text.split(" ");
    const lang_code = cmd_arr.at(-1);

    if (cmd_arr.length < 3) {
        ctx.reply("Вірний формат: setLocaleBotName ім'я локаль");
        return;
    }

    const new_name = cmd_arr.slice(1, -1).join(" ");

    try {
        const status = await ctx.api.setMyName(new_name, {
            language_code: lang_code as LanguageCode,
        });

        if (status) ctx.reply(`Ім'я успішно оновлено на: ${new_name}`);
    } catch (e) {
        if (e instanceof GrammyError) {
            ctx.reply(e.description);
        }

        logger.error(e);
    }
}

export default setLocaleBotName;
