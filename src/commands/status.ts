import { DADDY } from "../consts/const";
import type { MyContext } from "../types/context";
import { getStatusText } from "../utils/perfMetrics";

// Owner only. Reply goes to DM; the command message is deleted so nothing leaks into the chat.
export async function status(ctx: MyContext) {
    if (ctx.from?.id !== DADDY) return;

    ctx.deleteMessage().catch(() => {});
    await ctx.api.sendMessage(DADDY, getStatusText()).catch(() => {});
}

export default status;
