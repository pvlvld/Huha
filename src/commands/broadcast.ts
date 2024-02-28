import { Filter } from "grammy";
import { MyContext } from "../types/context";
import { getAllGroupsId } from "../db/group";
import { DADDY } from "../consts/const";
import { autoRetry } from "@grammyjs/auto-retry";

const autoRetryTransformer = autoRetry();

async function broadcast(ctx: Filter<MyContext, ":text">) {
  if (ctx.from?.id !== DADDY) return;
  if (!ctx.msg.reply_to_message) return;

  ctx.reply("☑️").catch((e) => console.error(e));

  ctx.api.config.use(async (prev, method, payload, signal) => {
    return autoRetryTransformer(prev, method, payload, signal);
  });

  const group_ids = await getAllGroupsId();

  for (let group of group_ids) {
    await ctx.api
      .forwardMessage(
        Number(group.id),
        ctx.msg.chat.id,
        ctx.msg.reply_to_message.message_id,
        { disable_notification: true },
      )
      .catch((e) => console.error(e));
  }
}

export default broadcast;
