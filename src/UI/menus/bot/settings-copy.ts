import { Menu, MenuRange } from "@grammyjs/menu";
import type { MyContext } from "../../../types/context";
import {
  formatChat,
  getChatSettings,
  setChatSettings,
} from "../../../helpers/chatSettings";
import { getAdminGroups } from "../../../handlers/privateChatHandler";
import { bot } from "../../../bot";

const settings_copy = new Menu<MyContext>("settings-copy", {
  autoAnswer: false,
}).dynamic(async (ctx) => {
  const range = new MenuRange<MyContext>();
  if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

  range
    .text("?", (ctx) => {
      ctx.answerCallbackQuery({
        text: "Ця функція дозволяє застосувати налаштування з іншого вашого чату.",
        show_alert: true,
      });
    })
    .row();

  const chats = await getAdminGroups(BigInt(ctx.from?.id ?? -1));
  const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));

  for (const id in chats) {
    range
      .text(chats[id], async (ctx) => {
        const settings = await getChatSettings(BigInt(id));
        setChatSettings(
          await formatChat(await bot.api.getChat(Number(chat_id))),
          settings,
        );
        ctx.answerCallbackQuery(
          `Успішно застосовано налаштування ${chats[id]}`,
        );
      })
      .row();
  }

  return range.row().back("🔙 Назад");
});

export default settings_copy;
