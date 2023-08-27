import { DADDY } from '../consts/const';
import { toggleSetting } from '../helpers/chatSettings';
import { STATUS_UK } from '../helpers/getSettingsStatus';
import { isFromAdmin } from '../helpers/isFromAdmin';
import { MyGroupContext } from '../types/context';

async function ruRemove(ctx: MyGroupContext) {
  if ((await isFromAdmin(ctx)) || ctx.from?.id === DADDY) {
    const new_status = await toggleSetting(BigInt(ctx.chat.id), 'ru_remove');

    ctx
      .reply(`${STATUS_UK[+new_status]} видалення російської.`)
      .catch(() => {});

    ctx.deleteMessage().catch(() => {});
  }
}

export default ruRemove;
