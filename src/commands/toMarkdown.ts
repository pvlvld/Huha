import cfg from "../cfg";
import { MyContext } from "../types/context";
import getUserNameLink from "../utils/getUsernameLink";

async function textToMarkdown(ctx: MyContext) {
    let text = `Повідомлення було згенеровано користувачем ${getUserNameLink.markdown(
        ctx.from?.full_name || "Невідоме ім'я",
        ctx.from?.username,
        ctx.from?.id || 777000,
    )} (@${ctx.from?.username || "-"})\n\n`;
    text += (ctx.msg?.text || ctx.msg?.caption || "/md Так а де?").slice(3);
    await ctx.reply(text, { parse_mode: "Markdown" }).catch((e) => {
        console.error(e);
        ctx.reply(
            `Не вдалося надіслати повідомлення. Спробуйте ще раз${cfg.AUTHOR_USERNAME ? ` або пінгоніть @${cfg.AUTHOR_USERNAME}` : ""}.`,
        ).catch((e) => {});
    });
}

export { textToMarkdown };
