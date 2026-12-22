import { isGroupAdmin } from "../../handlers/privateChatHandler";
import { updateChatSettingsParam } from "../../helpers/chatSettings";
import { type MyContext, type MyConversation } from "../../types/context";

async function askAndSetUserInputMediaRestrictionTime(
  conversation: MyConversation,
  ctx: MyContext
) {
  if (ctx.chat?.type !== "private") return;

  const userInputMsg = await conversation.wait();
  const chatIdMsg = userInputMsg?.msg?.reply_to_message;
  if (!chatIdMsg) return;

  userInputMsg.deleteMessage().catch(() => {});
  ctx.api.deleteMessage(ctx.chat.id, chatIdMsg.message_id).catch(() => {});

  let newRestrictionTime = parseInt(userInputMsg.msg.text || "");
  if (Number.isNaN(newRestrictionTime)) return;

  // restriction time shorter than 0 and longer than 366days will be infinite
  // https://core.telegram.org/bots/api#restrictchatmember
  newRestrictionTime = newRestrictionTime > 29 ? newRestrictionTime : 0;
  newRestrictionTime = newRestrictionTime > 31622400 ? 0 : newRestrictionTime;

  const requestMsgText = chatIdMsg.text;
  if (!requestMsgText) return;

  const chat_id = BigInt(requestMsgText.substring(requestMsgText.lastIndexOf("-")));
  if (!chat_id) return;

  if (!(await isGroupAdmin(BigInt(ctx.chat.id), chat_id))) return;

  await updateChatSettingsParam(
    chat_id,
    {
      media_restrict_time: newRestrictionTime,
    },
    BigInt(ctx.chat.id)
  );

  ctx
    .reply(`Встановлено час покарання ${newRestrictionTime}с.`, {
      parse_mode: "Markdown",
    })
    .catch((e) => {
      console.error(e);
    });
}

export default askAndSetUserInputMediaRestrictionTime;
