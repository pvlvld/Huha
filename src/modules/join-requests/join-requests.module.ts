import { Composer } from "grammy";
import type { MyContext } from "../../core/context";
import { onJoinRequest } from "./join-requests.handlers";

export function createJoinRequestsModule() {
    const composer = new Composer<MyContext>();
    composer.chatType(["group", "supergroup"]).on("chat_join_request", (ctx) => {
        onJoinRequest(ctx);
    });
    return composer;
}
