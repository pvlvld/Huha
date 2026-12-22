import { type MyContext } from "../../core/context";
import { getChatAdmins } from "../chat-settings/chatSettings";
import { parseCmdArgs } from "../../core/parseCmdArgs";
import config from "../../config";

async function getChatOwnerClickable(ctx: MyContext) {
    if (ctx.from?.id !== config.DADDY) return;
    if (!ctx.msg?.text) return;

    if (!ctx.msg?.text) return;

    const chat_id = BigInt(parseCmdArgs(ctx.msg.text)[0]);

    const chat_owner = [...(await getChatAdmins(ctx.api, chat_id)).values()].filter(
        (admin) => admin.status === "creator",
    );

    if (!chat_owner.length) return;

    return await ctx.reply(
        `[${chat_owner[0].name}](tg://user?id=${chat_owner[0].id})\n@${chat_owner[0].username || "-"}`,
        { parse_mode: "Markdown" },
    );
}

export default getChatOwnerClickable;
