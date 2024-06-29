import { type MyContext, type MyConversation } from "../../types/context";
import { addFullNameField } from "../../middlewares/addFullNameField";
import { isGroupAdmin } from "../../handlers/privateChatHandler";
import { getChatSettings, updateChatSettingsParam } from "../../helpers/chatSettings";
import { insertMessageTemplate } from "../../helpers/insertMessageTemplates";

export async function askAndSetUserInputReply(conversation: MyConversation, ctx: MyContext) {
  if (ctx.chat?.type !== "private") return;

  await conversation.run(addFullNameField);

  const userInputMsg = await conversation.wait();
  const chatIdMsg = userInputMsg?.msg?.reply_to_message;
  if (!chatIdMsg) return;

  userInputMsg.deleteMessage().catch(() => {});
  ctx.api.deleteMessage(ctx.chat.id, chatIdMsg.message_id).catch(() => {});

  let newReply = userInputMsg.msg?.text;
  if (!newReply) return;

  const requestMsgText = chatIdMsg.text;
  if (!requestMsgText) return;

  const chat_id = BigInt(requestMsgText.substring(requestMsgText.lastIndexOf("-")));
  if (!chat_id) return;

  if (!(await isGroupAdmin(BigInt(ctx.chat.id), chat_id))) return;

  const chat_settings = await getChatSettings(chat_id);

  if (newReply.length > chat_settings.reply_max_length) {
    ctx.reply(
      `Довжина відповіді ${newReply.length}. Максимальна довжина ${chat_settings.reply_max_length}`
    );
    return;
  }

  if (chat_settings.reply_msg.length >= chat_settings.reply_max_amount) {
    ctx.reply(
      `Досягнуто максимальної кількості відповідей ${chat_settings.reply_max_amount}. Видаліть одну з наявних.`
    );
    return;
  }

  chat_settings.reply_msg.push(newReply);

  await updateChatSettingsParam(
    chat_id,
    {
      reply_msg: chat_settings.reply_msg,
    },
    BigInt(ctx.chat.id)
  );

  ctx
    .reply(`Додано відповідь: ${insertMessageTemplate(newReply, ctx)}.`, {
      parse_mode: "Markdown",
    })
    .catch(() => {});
}
