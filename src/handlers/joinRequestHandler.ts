import { Filter } from 'grammy';
import { MyContext } from '../types/context';
import { getChatSettings } from '../helpers/chatSettings';

async function joinRequestHandler(ctx: Filter<MyContext, 'chat_join_request'>) {
  const chat_settings = await getChatSettings(BigInt(ctx.chat.id));
  const { join_allow_uk, join_decline_ru, join_allow_other } = chat_settings;
  const recruiter_lang = ctx.from.language_code;

  switch (recruiter_lang) {
    case 'uk':
      if (join_allow_uk) approveJoin(ctx);
      break;

    case 'ru':
      if (join_decline_ru) declineJoin(ctx);
      break;

    default:
      if (join_allow_other) approveJoin(ctx);
      break;
  }
}

function approveJoin(ctx: Filter<MyContext, 'chat_join_request'>) {
  return ctx.approveChatJoinRequest(ctx.from.id);
}

function declineJoin(ctx: Filter<MyContext, 'chat_join_request'>) {
  return ctx.declineChatJoinRequest(ctx.from.id);
}

export default joinRequestHandler;
