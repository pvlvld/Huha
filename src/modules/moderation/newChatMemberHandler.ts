import type { Filter } from "grammy";
import type { MyContext, MyGroupContext } from "../../core/context";
import { userHandler } from "./userHandler";

export async function newChatMemberHandler(ctx: Filter<MyContext, "message:new_chat_members">) {
    // Telegram lists everybody added at once in one message. The checks read `ctx.from`, so each member gets
    // a context of their own. One after another, so that a raid does not turn into a burst of parallel requests.
    for (const member of ctx.msg.new_chat_members) {
        await userHandler(Object.create(ctx, { from: { value: member } }) as MyGroupContext);
    }
}
