import { DADDY } from "../consts/const";
import type { MyContext } from "../types/context";
import { getStatusText, resetMetrics } from "../utils/perfMetrics";

// Owner only. `!status` replies in the same chat; `!status reset` clears the detection samples.
export async function status(ctx: MyContext) {
    if (ctx.from?.id !== DADDY) return;

    const arg = ctx.message?.text?.trim().split(/\s+/)[1]?.toLowerCase();
    if (arg === "reset") {
        resetMetrics();
        await ctx
            .reply("metrics reset", { reply_parameters: { message_id: ctx.msgId! } })
            .catch(() => {});
        return;
    }

    await ctx
        .reply(getStatusText(), { reply_parameters: { message_id: ctx.msgId! } })
        .catch(() => {});
}

export default status;
