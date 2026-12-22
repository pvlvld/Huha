import { STATUS_UK } from "../UI/menus/bot/utils";
import config from "../config";
import { toggleSetting } from "../helpers/chatSettings";
import { isFromAdmin } from "../core/permissions";
import { MyGroupContext } from "../core/context";

async function ruRemove(ctx: MyGroupContext) {
    if ((await isFromAdmin(ctx)) || ctx.from?.id === config.DADDY) {
        const new_status = await toggleSetting(ctx.api, BigInt(ctx.chat.id), "ru_remove");

        ctx.reply(`${STATUS_UK[+new_status]} видалення російської.`).catch(() => {});

        ctx.deleteMessage().catch(() => {});
    }
}

export default ruRemove;
