import { Chat, User } from '@grammyjs/types';
import { bot } from '../bot';

// TODO:
// - Realize profile pic checking
// - Check by user ID
// - Save user ID if it not exists in the RU_IDS
// - mb a little bit machine learning

if (!process.env.RU_USERNAMES || !process.env.RU_NAMES)
  throw new Error('ruspig PATTERN must be defined');

const RU_USERNAMES = process.env.RU_USERNAMES?.split('|');
const RU_NAMES = process.env.RU_NAMES?.split('|');

export async function userHandler(from: User, chat: Chat) {
  if (!isBadBoy(from)) return false;
  bot.api.banChatMember(chat.id, from.id).catch((err) => {});
  return true;
}

function isBadBoy(from: User) {
  return (
    isRuName(`${from.first_name} ${from.last_name || ''}`) ||
    (!!from.username && isRuUsername(from.username))
  );
}

function isRuUsername(username: string): boolean {
  username = username.toLowerCase();
  for (const ru_username of RU_USERNAMES) {
    if (username.indexOf(ru_username) !== -1) return true;
  }
  return false;
}

function isRuName(full_name: string): boolean {
  full_name = full_name.toLowerCase();

  for (const ru_name of RU_NAMES) {
    if (full_name.indexOf(ru_name) !== -1) return true;
  }
  return false;
}

// async function isRuProfilePic(from: User) {
//   const profile_pic = (
//     await bot.api.getUserProfilePhotos(from.id, { limit: 1 })
//   ).photos[1];

//   return false;
// }

// function isRuID(from: User) {}
