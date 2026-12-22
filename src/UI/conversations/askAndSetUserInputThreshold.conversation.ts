import { isGroupAdmin } from "../../handlers/privateChatHandler";
import { updateChatSettingsParam } from "../../helpers/chatSettings";
import { type MyContext, type MyConversation } from "../../types/context";
import numberRangeLimiter from "../../utils/numberRangeLimiter";

export async function askAndSetUserInputThreshold(conversation: MyConversation, ctx: MyContext) {
  if (ctx.chat?.type !== "private") return;

  const userInputMsg = await conversation.wait();
  const chatIdMsg = userInputMsg?.msg?.reply_to_message;
  if (!chatIdMsg) return;

  userInputMsg.deleteMessage().catch(() => {});
  ctx.api.deleteMessage(ctx.chat.id, chatIdMsg.message_id).catch(() => {});

  let newThreshold = parseInt(userInputMsg.msg.text || "");
  if (Number.isNaN(newThreshold)) return;

  newThreshold = numberRangeLimiter(newThreshold, 1, 100);

  const requestMsgText = chatIdMsg.text;
  if (!requestMsgText) return;

  const chat_id = BigInt(requestMsgText.substring(requestMsgText.lastIndexOf("-")));
  if (!chat_id) return;

  if (!(await isGroupAdmin(BigInt(ctx.chat.id), chat_id))) return;

  await updateChatSettingsParam(
    BigInt(chat_id),
    {
      ru_threshold: newThreshold,
    },
    BigInt(ctx.chat.id)
  );

  ctx
    .reply(
      `Встановлено поріг \\${newThreshold}%\\.\n||Меню не оновлюється автоматично, щоб зробити це вручну, натисніть на кнопку з відсотком\\.||`,
      {
        parse_mode: "MarkdownV2",
      }
    )
    .catch(() => {});
}
