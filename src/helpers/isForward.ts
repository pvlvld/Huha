import { matchFilter } from "grammy";
import { MyContext } from "../core/context";

export function isForward(ctx: MyContext) {
    return matchFilter(":forward_origin")(ctx);
}
