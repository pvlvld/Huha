import { Message, Chat, User } from '@grammyjs/types';
import { getChatAdmins } from './getChatAdmins';

export async function isFromAdmin(
  message: Message,
  chat: Chat,
  from: User
): Promise<boolean> {
  return (
    isFromThisChat(chat, from) ||
    isForwardFromThisChat(message) ||
    isFromLinkedGroup(from) ||
    (await isFromAdminWithDelMsgPerm(chat, from)) ||
    (await isFromChatCreator(chat, from))
  );
}

function isFromThisChat(chat: Chat, from: User): boolean {
  if (!from?.id || !chat?.id) return false;
  if (from.id === chat.id) return true;
  return false;
}

function isForwardFromThisChat(message: Message): boolean {
  if (!message.sender_chat || !message.forward_from_chat) return false;
  if (message.forward_from_chat.id === message.sender_chat.id) return true;
  return false;
}

function isFromLinkedGroup(from: User): boolean {
  if (from.username === 'GroupAnonymousBot') return true;
  return false;
}

async function isFromAdminWithDelMsgPerm(
  chat: Chat,
  from: User
): Promise<boolean> {
  if (!chat) return false;
  const admins = await getChatAdmins(chat.id);
  if (!admins) return false;

  for (let i = 0; i < admins.length; i++) {
    if (admins[i].user.id === from.id && admins[i].status === 'creator') {
      return true;
    }

    if (
      admins[i].user.id === from?.id &&
      //@ts-expect-error
      admins[i].can_delete_messages === true
    ) {
      return true;
    }
  }
  return false;
}

async function isFromChatCreator(chat: Chat, from: User): Promise<boolean> {
  if (!chat) return false;
  const admins = await getChatAdmins(chat.id);
  if (!admins) return false;

  for (let i = 0; i < admins.length; i++) {
    if (admins[i].user.id === from?.id && admins[i].status === 'creator') {
      return true;
    }
  }
  return false;
}
