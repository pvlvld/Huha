const ALLOWED_CHATS = ['-1001610224897', '-1001607378932'];

export async function isAllowedChat(ctx: any) {
  return ALLOWED_CHATS.indexOf(String(ctx.chat.id)) !== -1;
}
