import { Composer } from "grammy";
import type { MyContext } from "../../core/context";
import joinRequestHandler from "./joinRequestHandler";

export function createJoinRequestsModule() {
    const composer = new Composer<MyContext>();
    composer.chatType(["group", "supergroup"]).on("chat_join_request", async (ctx) => {
        joinRequestHandler(ctx);
    });
    return composer;
}
