import { isGroupAdmin } from "../../handlers/privateChatHandler";
import { updateChatSettingsParam } from "../../helpers/chatSettings";
import { type MyContext, type MyConversation } from "../../types/context";
import numberRangeLimiter from "../../utils/numberRangeLimiter";

export async function askAndSetUserInputTtl(conversation: MyConversation, ctx: MyContext) {
  if (ctx.chat?.type !== "private") return;

  const userInputMsg = await conversation.wait();
  const chatIdMsg = userInputMsg?.msg?.reply_to_message;
  if (!chatIdMsg) return;

  userInputMsg.deleteMessage().catch(() => {});
  ctx.api.deleteMessage(ctx.chat.id, chatIdMsg.message_id).catch(() => {});

  let newTtl = parseInt(userInputMsg.msg.text || "");
  if (Number.isNaN(newTtl)) return;

  newTtl = numberRangeLimiter(newTtl, 5, 1800);

  const requestMsgText = chatIdMsg.text;
  if (!requestMsgText) return;

  const chat_id = BigInt(requestMsgText.substring(requestMsgText.lastIndexOf("-")));
  if (!chat_id) return;

  if (!(await isGroupAdmin(BigInt(ctx.chat.id), chat_id))) return;

  await updateChatSettingsParam(chat_id, { reply_ttl: newTtl }, BigInt(ctx.chat.id));

  ctx
    .reply(
      `Встановлено затримку \\${newTtl}с\\.\n||Меню не оновлюється автоматично, щоб зробити це вручну, натисніть на кнопку з затримкою\\.||`,
      {
        parse_mode: "MarkdownV2",
      }
    )
    .catch(() => {});
}
