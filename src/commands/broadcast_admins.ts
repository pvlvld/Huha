import { Filter } from "grammy";
import { MyContext } from "../types/context";
import { DADDY } from "../consts/const";
import { autoRetry } from "@grammyjs/auto-retry";
import { getAllAdminId } from "../db/admin";

const autoRetryTransformer = autoRetry();

async function broadcast_admins(ctx: Filter<MyContext, ":text">) {
  if (ctx.from?.id !== DADDY) return;
  if (!ctx.msg.reply_to_message) return;
  console.log("Broadcasting to admins...")

  ctx.reply("☑️").catch((e) => console.error(e));

  ctx.api.config.use(async (prev, method, payload, signal) => {
    return autoRetryTransformer(prev, method, payload, signal);
  });

  const admin_ids = await getAllAdminId();

  for (let admin of admin_ids) {
    await ctx.api
      .forwardMessage(Number(admin.id), ctx.msg.chat.id, ctx.msg.reply_to_message.message_id, {
        disable_notification: true,
      })
      .catch((e) => console.error(e));
  }
}

export default broadcast_admins;
