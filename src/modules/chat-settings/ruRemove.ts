import config from "../../config";
import { toggleSetting } from "./chat-settings.service";
import { isFromAdmin } from "../chats";
import { MyGroupContext } from "../../core/context";

async function ruRemove(ctx: MyGroupContext) {
    if ((await isFromAdmin(ctx)) || ctx.from?.id === config.DADDY) {
        const new_status = await toggleSetting(ctx.api, BigInt(ctx.chat.id), "ru_remove");

        ctx.reply(`${new_status ? "Увімкнено" : "Вимкнено"} видалення російської.`).catch(() => {});

        ctx.deleteMessage().catch(() => {});
    }
}

export default ruRemove;
