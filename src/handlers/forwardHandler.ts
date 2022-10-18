import { Message, Chat } from '@grammyjs/types';
import { Context } from 'grammy';
import { bot } from '../bot';
import { errorHandler } from './errorHandler';

//only in lowercase
//TODO:
// move to DB
// use Trie structure
const RESTRICTED_GROUPS_NAME = ['труха'];

const RESTRICTED_GROUPS_ID = [
  1, // Крокодил
  2, // Шептун Украина Война
  3, // Легитимний
  4, // Анатолий Шарий
  4, // Резидент
  4, // #МОНТЯН!
  4, // ЗеРада
  4, // Open Ukraine | Откритая Украина
  4, // UKR LEAKS
  4, // Сплетница
  4, // Картель
  4, // Ольга Шарий
  4, // Украина.ру
  4, // MediaKiller
  4, // ТелеДНО
  4, // Женщина с косой
  4, // Типичная Одесса
  4, // Война с фейками
  4, // Главное в Херсоне
  4, // Черний Квартал
  4, // НачШтабу
  4, // Бунтарь
  4, // наглий
  4, // Украина. Спецоперация. Мониторинг.
  4, // Я <3 Краматорськ
  4, // Одесский фраер
  4, // Запрещенная Украина
  4, // Отряд Ковпака
  4, // Шкварка News
  4, // Кріт СБУ
  4, // цибуля юа
  4, // Администрация города Мелитополя
  4, // Лисичанськ. Северодонецк. Рубежное.
  4, // Ditry Harry | Игорь Гомольский
  4, // Партия Шария
  4, // Черговий ООС
  4, // Нетипичное Запорожье
  4, // Новости Херсонщини
  4, // Главное в Геническе
  4, // Херсон Life Новости
  4, // Украинский формат
  4, // Главное в Мелитополе
  4, // Тень на плетень
  4, // Нетипичное Запорожье
  4, // Херсон live
  4, // Кривой Рог онлайн
  4, // Николаев live
  4, // Тремпель Харьков
  4, // ХтоШо
  4, // 93 бригада "Холодний Яр" | ОБРАТНАЯ СТОРОНА
  4, // Главное в Чернобаевке
  4, // Новий Мелитополь
  4, // Military photographer
  4, // ЗЕладния
  4, // ХЕРСОН сегодня
  4, // Херсонский Весник
  4, // Главное в Каховке и Новой Каховке
  4, // Главное в Скадовске
  4, // Чернигов
  4, // Суми
  4, // Глухов
  4, // Бровари
  4, // Шостка
  4, // Васильков
  4, // Новгород-Северский
  4, // Нежин
  4, // Обухов
  4, // Белая Церковь
  4, // Овруч
  4, // Ромни
  4, // Носовка
  4, // Славутич
  4, // Бахмач
  4, // Прилуки
  4, // Ирпень
  4, // Березань
  4, // Ахтирка
  4, // Конотоп
  4, // Бердянск ZaVtra
  4, // Новий Мельтополь
  4, // Южний Плацдарм
  4, // Енергодар Тудей
  4, // Токмак Сегодня
  4, // Главное в Пологах
  4, // Главное в Енергодаре
  4, // Харьковские антифашисти
  4, // Друзья Алексея Селиванова
  4, // Администрация города Васильевка
  4, // Нетленка
];

export async function forwardHandler(message: Message, chat: Chat) {
  if (message.forward_from_chat?.type === 'private') return;
  if (message.forward_from_chat?.title === undefined) return;

  const title = message.forward_from_chat.title.toLowerCase();
  for (let i = 0; i < RESTRICTED_GROUPS_NAME.length; i++) {
    if (title.indexOf(RESTRICTED_GROUPS_NAME[i]) !== -1) {
      bot.api
        .deleteMessage(chat.id, message.message_id)
        .catch((err: any) => errorHandler(err, chat, forwardHandler.name));
      return;
    }
  }

  const chat_id = message.forward_from_chat.id;
  for (let i = 0; i < RESTRICTED_GROUPS_ID.length; i++) {
    if (RESTRICTED_GROUPS_ID.indexOf(chat_id) !== -1) {
      bot.api
        .deleteMessage(chat.id, message.message_id)
        .catch((err: any) => errorHandler(err, chat, forwardHandler.name));
      return;
    }
  }
  return;
}
