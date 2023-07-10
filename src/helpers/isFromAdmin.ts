import type { Message, Chat, User } from '@grammyjs/types';
import { getChatAdmins } from './getChatAdmins';
import { getLinkedChannel } from './getLinkedChannel';

export async function isFromAdmin(
  message: Message,
  chat: Chat,
  from: User,
  ignore_roles?: boolean
): Promise<boolean> {
  return (
    isFromThisChat(chat, message) ||
    isForwardFromThisChat(message) ||
    isAdmin(chat, from, ignore_roles) ||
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

async function isAdmin(
  chat: Chat,
  from: User,
  include_roles?: boolean
): Promise<boolean> {
  const admins = await getChatAdmins(BigInt(chat.id));
  if (!admins.size) return false;
  for (const admin of admins) {
    if (admin.id === BigInt(from.id)) {
      return (
        admin.status === 'creator' ||
        admin.has_moder_perm === true ||
        (!!include_roles && admin.status === 'administrator')
      );
    }
  }

  return false;
}

async function isFromChatCreator(chat: Chat, from: User): Promise<boolean> {
  const admins = await getChatAdmins(BigInt(chat.id));
  if (!admins.size) return false;

  for (const admin of admins) {
    if (admin.id === BigInt(from.id) && admin.status === 'creator') {
      return true;
    }
  }

  return false;
}

async function isFromLinkedChannel(chat: Chat, from: User, message: Message) {
  if (!message.sender_chat) return false;
  const linked_chat_id = await getLinkedChannel(BigInt(chat.id));
  return linked_chat_id === message.sender_chat.id;
}
