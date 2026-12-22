import config from "../../config";
import { logger } from "../../core/logger";
import { MyContext } from "../../core/context";
import getUserNameLink from "../../core/getUsernameLink";

async function textToMarkdown(ctx: MyContext) {
    let text = `Повідомлення було згенеровано користувачем ${getUserNameLink.markdown(
        ctx.from?.full_name || "Невідоме ім'я",
        ctx.from?.username,
        ctx.from?.id || 777000,
    )} (@${ctx.from?.username || "-"})\n\n`;
    text += (ctx.txt ?? "/md Так а де?").slice(3);
    await ctx.reply(text, { parse_mode: "Markdown" }).catch((e) => {
        logger.error(e);
        ctx.reply(
            `Не вдалося надіслати повідомлення. Спробуйте ще раз${config.AUTHOR_USERNAME ? ` або пінгоніть @${config.AUTHOR_USERNAME}` : ""}.`,
        ).catch((e) => {});
    });
}

export { textToMarkdown };
