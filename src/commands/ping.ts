import { DADDY } from "../consts/const";
import { MyContext } from "../types/context";

async function ping(ctx: MyContext) {
    if (ctx.from?.id !== DADDY) return;

    const timeStart = Date.now();
    await ctx.reply("Понг 🏓");
    ctx.reply(`Пінг: ${Date.now() - timeStart}`);
}

export default ping;
