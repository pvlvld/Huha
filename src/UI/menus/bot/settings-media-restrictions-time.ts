import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import { getChatSettingsParam } from "../../../helpers/chatSettings";

const settings_media_restrictions_time = new Menu<MyContext>("settings-media-restriction-time")
    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));

        range
            .text(
                `Термін: ${await getChatSettingsParam(ctx.api, chat_id, "media_restrict_time")} секунд`,
            )
            .row()
            .text("Змінити", async (ctx) => {
                await ctx.reply(
                    `Надішліть бажаний термін покарання в секундах.\nЯкщо термін покарання менше 30с або більше року, тоді воно [буде вічним](https://core.telegram.org/bots/api#restrictchatmember).\nid: ${chat_id}`,
                    {
                        reply_markup: { force_reply: true },
                        parse_mode: "Markdown",
                        link_preview_options: { is_disabled: true },
                    },
                );
                await ctx.conversation.enter("askAndSetUserInputMediaRestrictionTime");
            })
            .row();

        return range;
    })
    .back("🔙 Назад");

export default settings_media_restrictions_time;
