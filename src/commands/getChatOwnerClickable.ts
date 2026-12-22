import { type MyContext } from "../types/context";
import { getChatAdmins } from "../helpers/getChatAdmins";
import { parseCmdArgs } from "../helpers/parseCmdArgs";
import { DADDY } from "../consts/const";

async function getChatOwnerClickable(ctx: MyContext) {
    if (ctx.from?.id !== DADDY) return;
    if (!ctx.msg?.text) return;

    if (!ctx.msg?.text) return;

    const chat_id = BigInt(parseCmdArgs(ctx.msg.text)[0]);

    const chat_owner = [...(await getChatAdmins(chat_id))].filter(
        (admin) => admin.status === "creator",
    );

    if (!chat_owner.length) return;

    return await ctx.reply(
        `[${chat_owner[0].name}](tg://user?id=${chat_owner[0].id})\n@${chat_owner[0].username || "-"}`,
        { parse_mode: "Markdown" },
    );
}

export default getChatOwnerClickable;
