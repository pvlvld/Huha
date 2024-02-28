import { Menu } from "@grammyjs/menu";
import { MyContext } from "../../../types/context";
import resetChatSettings from "../../../helpers/resetChatSettings";

const settings_filters = new Menu<MyContext>("settings-filters")
  .submenu("російська", "settings-ru")
  .row()
  .submenu("Попередження", "settings-alert")
  .row()
  .submenu("Медіа", "settings-media")
  .row()
  .submenu("Запити на вступ", "settings-joinRequests")
  .row()
  .submenu("Ігнорування", "settings-ignore")
  .row()
  .submenu("Копіювати налаштування", "settings-copy")
  .row()
  .text("Скинути налаштування", (ctx) => {
    if (!ctx.msg?.text) return ctx.reply("Щось пішло не так");

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")),
    );

    resetChatSettings(BigInt(ctx.from.id), chat_id);
  })
  .row()
  .back("🔙 Назад", (ctx) => ctx.editMessageText("Налаштування"));

export default settings_filters;
