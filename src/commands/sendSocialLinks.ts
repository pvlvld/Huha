import { Message, Chat } from '@grammyjs/types';
import { bot } from '../bot';
import { DEFAULT_TTL } from '../consts/const';
import { deleteMessage } from '../helpers/deleteMessage';
import { POLINA_SOCIAL_LINKS } from '../UI/menus/polina/polinaSocialLinks';

const img =
  'AgACAgIAAxkBAAOfYumUMxxEqikyD_76DBc8-2nOaJ0AAsW9MRtca1FLcqFq_YThK4sBAAMCAAN5AAMpBA';

// new InputFile(path.join(__dirname, '../UI/img/img/polina/polina_eye.jpg'))

export async function sendMenuWithImg(message: Message, chat: Chat) {
  const reply = await bot.api
    .sendPhoto(chat.id, img, {
      reply_markup: POLINA_SOCIAL_LINKS,
    })
    .catch((err) => console.error(err));

  deleteMessage(chat.id, message.message_id);
  if (!reply) return;
  setTimeout(() => {
    deleteMessage(reply.chat.id, reply.message_id);
  }, DEFAULT_TTL);
}
