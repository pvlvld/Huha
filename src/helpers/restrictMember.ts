import { matchFilter } from 'grammy';
import { MyGroupContext } from '../types/context';

const mute_permissions = {
  can_send_messages: false,
  can_send_audios: false,
  can_send_documents: false,
  can_send_other_messages: false,
  can_send_photos: false,
  can_send_polls: false,
  can_send_video_notes: false,
  can_send_videos: false,
  can_send_voice_notes: false,
  can_invite_users: false,
  can_pin_messages: false,
};

const restrictMember = {
  mute: (ctx: MyGroupContext) => {
    return ctx
      .restrictAuthor(mute_permissions, { until_date: getUntilDate(ctx) })
      .catch((e) => {
        console.error(e);
        return false;
      });
  },

  ban: (ctx: MyGroupContext) => {
    return ctx.banAuthor({ until_date: getUntilDate(ctx) }).catch((e) => {
      console.error(e);
      return false;
    });
  },

  settings_based: (ctx: MyGroupContext): Promise<boolean> => {
    const restrict_type =
      matchFilter(':text')(ctx) || matchFilter(':caption')(ctx)
        ? ctx.chat.settings.ru_restrict_type
        : ctx.chat.settings.media_restrict_type;

    switch (restrict_type) {
      case 'off':
        return new Promise(() => false);

      case 'mute':
        return restrictMember.mute(ctx);

      case 'ban':
        return restrictMember.ban(ctx);
    }
  },
};

function getUntilDate(ctx: MyGroupContext) {
  return Date.now() / 1000 + ctx.chat.settings.media_restrict_time;
}

export default restrictMember;
