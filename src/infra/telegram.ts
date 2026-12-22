import { autoRetry } from "@grammyjs/auto-retry";
import { Bot, type Context, type Transformer } from "grammy";
import { BotContext } from "../core/context";

const autoRetryTransformer = autoRetry({
    maxDelaySeconds: 60,
    maxRetryAttempts: 3,
});

/** Only calls that are safe to repeat and worth waiting for. */
export const retrySomeMethods: Transformer = async (prev, method, payload, signal) => {
    if (
        ["getChat", "getChatMemberCount", "deleteMessage", "answerCallbackQuery"].includes(method)
    ) {
        return autoRetryTransformer(prev, method, payload, signal);
    }

    return prev(method, payload, signal);
};

/** A bot whose contexts are `BotContext` and whose API retries. */
export function createBot<C extends Context = BotContext>(token: string): Bot<C> {
    const bot = new Bot<C>(token, {
        // grammY types it for its own `Context` only, `C` is what the handlers see.
        ContextConstructor: BotContext as unknown as new (
            ...args: ConstructorParameters<typeof Context>
        ) => C,
    });
    bot.api.config.use(retrySomeMethods);
    return bot;
}
