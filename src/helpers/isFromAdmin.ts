import type { Message, Chat, User } from '@grammyjs/types';
import { getChatAdmins } from './getChatAdmins';
import { getLinkedChannel } from './getLinkedChannel';

export async function isFromAdmin(
  message: Message,
  chat: Chat,
  from: User
): Promise<boolean> {
  return (
    isFromThisChat(chat, message) ||
    isForwardFromThisChat(message) ||
    (await isFromAdminWithModerPerm(chat, from)) ||
    // (await isFromChatCreator(chat, from)) ||
    (await isFromLinkedChannel(chat, from, message))
  );
}

function isFromThisChat(chat: Chat, message: Message): boolean {
  if (!message.sender_chat) return false;
  if (message.sender_chat.id === chat.id) return true;
  return false;
}

function isForwardFromThisChat(message: Message): boolean {
  if (!message.sender_chat || !message.forward_from_chat) return false;
  if (message.forward_from_chat.id === message.sender_chat.id) return true;
  return false;
}

async function isFromAdminWithModerPerm(
  chat: Chat,
  from: User
): Promise<boolean> {
  const admins = await getChatAdmins(chat.id);
  if (!admins.size) return false;
  for (const admin of admins) {
    if (
      admin.id === from.id &&
      (admin.status === 'creator' || admin.has_moder_perm === true)
    ) {
      return true;
    }
  }

  return false;
}

async function isFromChatCreator(chat: Chat, from: User): Promise<boolean> {
  const admins = await getChatAdmins(chat.id);
  if (!admins.size) return false;

  for (const admin of admins) {
    if (admin.id === from.id && admin.status === 'creator') {
      return true;
    }
  }

  return false;
}

async function isFromLinkedChannel(chat: Chat, from: User, message: Message) {
  if (!message.sender_chat) return false;
  const linked_chat_id = await getLinkedChannel(chat.id);
  return linked_chat_id === message.sender_chat.id;
}
