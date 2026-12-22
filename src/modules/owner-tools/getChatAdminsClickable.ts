import { type MyContext } from "../../core/context";
import { getChatAdmins } from "../chat-settings/chatSettings";
import { parseCmdArgs } from "../../core/parseCmdArgs";
import config from "../../config";

async function getChatAdminsClickable(ctx: MyContext) {
    if (ctx.from?.id !== config.DADDY) return;
    if (!ctx.msg?.text) return;

    const chat_id = BigInt(parseCmdArgs(ctx.msg.text)[0]);

    const chat_admins = [...(await getChatAdmins(ctx.api, chat_id)).values()].filter(
        (admin) => admin.has_moder_perm === true,
    );

    if (!chat_admins.length) return;

    let reply = "";

    chat_admins.forEach((admin) => {
        reply += `\n\n[${admin.name}](tg://user?id=${admin.id})\n@${admin.username || "-"}`;
    });

    return await ctx.reply(reply, { parse_mode: "Markdown" });
}

export default getChatAdminsClickable;
