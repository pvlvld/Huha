import config from "../config";
import type { MyContext } from "./context";

export const isOwner = (ctx: MyContext) => ctx.from?.id === config.DADDY;
