import { Menu } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import resetChatSettings from "../../../helpers/resetChatSettings";
import { getChatOwner } from "../../../helpers/chatSettings";
import { getChatAdmins } from "../../../helpers/chatSettings";
import Escape from "../../../utils/escape";

const settings_filters = new Menu<MyContext>("settings-filters")
    .submenu("російська", "settings-ru")
    .row()
    .submenu("Попередження", "settings-alert")
    .row()
    .submenu("CAS / Спам", "settings-cas")
    .row()
    .submenu("Медіа", "settings-media")
    .row()
    .submenu("Запити на вступ", "settings-joinRequests")
    .row()
    .submenu("Ігнорування", "settings-ignore")
    .row()
    .submenu("Повільний режим", "settings-slow-mode")
    .row()
    .submenu("Копіювати налаштування", "settings-copy")
    .row()
    .text("Скинути налаштування", async (ctx) => {
        if (!ctx.msg?.text) return ctx.reply("Щось пішло не так");

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));

        resetChatSettings(ctx.api, chat_id);

        // - inform chat owner - //

        const owner_id = Number((await getChatOwner(ctx.api, chat_id))?.id ?? 0);
        if (owner_id == 0 || owner_id === ctx.from.id) {
            return;
        }
        let admin_name = "Адмін";
        for (let admin of (await getChatAdmins(ctx.api, chat_id)).values()) {
            if (Number(admin.id) === ctx.from.id) {
                admin_name = admin.name;
                break;
            }
        }

        const title = (await ctx.api.getChat(Number(chat_id))).title || String(chat_id);

        ctx.api
            .sendMessage(
                owner_id,
                `${Escape.html(title)}\n${Escape.html(admin_name)} скинув налаштування чату.`,
                {
                    disable_notification: true,
                    link_preview_options: { is_disabled: true },
                    parse_mode: "HTML",
                },
            )
            .catch((e) => {});
    })
    .row()
    .back("🔙 Назад", (ctx) => ctx.editMessageText("Налаштування"));

export default settings_filters;
