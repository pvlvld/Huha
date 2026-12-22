import { matchFilter } from "grammy";
import { MyContext } from "../types/context";

export function isForward(ctx: MyContext) {
    return matchFilter(":forward_origin")(ctx);
}
