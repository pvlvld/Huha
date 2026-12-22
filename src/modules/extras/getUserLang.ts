import { HearsContext } from "grammy";
import { MyGroupContext } from "../../core/context";

async function getUserLang_cmd(ctx: HearsContext<MyGroupContext>) {
    if (ctx.msg.reply_to_message?.from?.first_name) {
        ctx.reply(
            `Мова інтерфейсу ${ctx.msg.reply_to_message.from.first_name} - ${
                ctx.msg.reply_to_message.from.language_code ?? "Невідома."
            }\nЩоб мова оновилась на серверах телеграму, потрібно перезапустити застосунок після її зміни.`,
        );
    } else {
        ctx.reply(
            `Мова інтерфейсу ${ctx.msg.from.first_name} - ${
                ctx.from.language_code ?? "Невідома."
            }\nЩоб мова оновилась на серверах телеграму, потрібно перезапустити застосунок після її зміни.`,
        );
    }
}

export { getUserLang_cmd };
