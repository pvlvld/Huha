import { Menu, MenuRange } from "@grammyjs/menu";
import type { MyContext } from "../../../core/context";
import { formatChat, getChatSettings, setChatSettings } from "../../../helpers/chatSettings";
import { getAdminGroups } from "../../../helpers/settingsAccess";
import { getChatOwner } from "../../../helpers/chatSettings";
import { getChatAdmins } from "../../../helpers/chatSettings";
import Escape from "../../../utils/escape";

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
                const settings = await getChatSettings(ctx.api, BigInt(id));
                await setChatSettings(
                    ctx.api,
                    await formatChat(ctx.api, await ctx.api.getChat(Number(chat_id))),
                    settings,
                );
                ctx.answerCallbackQuery(`Успішно застосовано налаштування ${chats[id]}`);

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

                ctx.api
                    .sendMessage(
                        owner_id,
                        `${Escape.html(chats[Number(chat_id)] || String(chat_id))}\n${Escape.html(
                            admin_name,
                        )} встановив налаштування з чату ${Escape.html(chats[id])}`,
                        {
                            disable_notification: true,
                            link_preview_options: { is_disabled: true },
                            parse_mode: "HTML",
                        },
                    )
                    .catch((e) => {});
            })
            .row();
    }

    return range.row().back("🔙 Назад");
});

export default settings_copy;
