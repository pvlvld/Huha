import { isGroupAdmin } from '../../handlers/privateChatHandler';
import { updateChatSettingsParam } from '../../helpers/chatSettings';
import { type MyContext, type MyConversation } from '../../types/context';

export async function askAndSetUserInputTtl(
  conversation: MyConversation,
  ctx: MyContext
) {
  if (ctx.chat?.type !== 'private') return;

  const userInputMsg = await conversation.wait();
  const chatIdMsg = userInputMsg?.msg?.reply_to_message;
  if (!chatIdMsg) return;

  userInputMsg.deleteMessage();
  ctx.api.deleteMessage(ctx.chat.id, chatIdMsg.message_id);

  const newTtl = parseInt(userInputMsg.msg.text || '0');
  if (!newTtl) return;

  const requestMsgText = chatIdMsg.text;
  if (!requestMsgText) return;

  const chat_id = Number(
    requestMsgText.substring(requestMsgText.lastIndexOf('-'))
  );
  if (!chat_id) return;

  if (!(await isGroupAdmin(ctx.chat.id, chat_id))) return;

  updateChatSettingsParam(chat_id, { reply_ttl: newTtl });

  ctx.reply(
    `Встановлено затримку \\${newTtl}с\\.\n||Меню не оновлюється автоматично, щоб зробити це вручну, натисніть на кнопку з затримкою\\.||`,
    {
      parse_mode: 'MarkdownV2',
    }
  );
}
