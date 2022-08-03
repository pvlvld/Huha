export function isReply(ctx: any) {
  return !!ctx.msg?.reply_to_message?.message_id;
}
