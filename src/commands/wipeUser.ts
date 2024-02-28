import type { MyGroupContext } from "../types/context";
import type { Message } from "@grammyjs/types";
import { bot } from "../bot";
import { isReply } from "../helpers/isReply";
import { DADDY } from "../consts/const";

export async function wipeUser(ctx: MyGroupContext) {
  if (!ctx.msg?.text) return;
  if (ctx.from?.id !== DADDY) return;

  const chat_id = ctx.chat.id;
  const command = ctx.msg.text;
  const target_id = parseTargetId(command, ctx.msg);

  if (!target_id) return;

  bot.api
    .banChatMember(chat_id, target_id, { until_date: 0, revoke_messages: true })
    .catch((error) => {
      console.log(error);
    });
}

function parseTargetId(command: string, message: Message): number | undefined {
  const cmd_elements: any[] = command.split(/\s+/, 2);
  if (!isNaN(cmd_elements[1])) return Number(cmd_elements[1]);
  if (isReply(message)) return Number(message.reply_to_message?.from?.id);

  return undefined;
}
