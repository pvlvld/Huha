export function isForward(ctx: any) {
  const forwardFromChat =
    ctx.message && typeof ctx.message.forward_from_chat === 'object';

  return forwardFromChat;
}
