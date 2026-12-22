import config from "../../config";
import { MyContext } from "../../core/context";

async function ping(ctx: MyContext) {
    if (ctx.from?.id !== config.DADDY) return;

    const timeStart = Date.now();
    await ctx.reply("Понг 🏓");
    ctx.reply(`Пінг: ${Date.now() - timeStart}`);
}

export default ping;
