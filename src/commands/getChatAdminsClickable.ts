import { type MyContext } from "../types/context";
import { getChatAdmins } from "../helpers/getChatAdmins";
import { parseCmdArgs } from "../helpers/parseCmdArgs";
import { DADDY } from "../consts/const";

async function getChatAdminsClickable(ctx: MyContext) {
    if (ctx.from?.id !== DADDY) return;
    if (!ctx.msg?.text) return;

    const chat_id = BigInt(parseCmdArgs(ctx.msg.text)[0]);

    const chat_admins = [...(await getChatAdmins(chat_id))].filter(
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
