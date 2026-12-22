/** The list of the chats the user may configure: the menu under /settings. */
import { Menu, MenuRange } from "@grammyjs/menu";
import config from "../../../config";
import type { MyContext } from "../../../core/context";
import { getBotPermissions } from "../../chats";
import { BOT_MUST_BE_ADMIN, NO_SETTINGS_RIGHTS, noChatsHelp } from "../chat-settings.texts";
import {
    getAdminGroups,
    hasGroupsWithoutRights,
    verifyGroupAdmin,
} from "../settings-access.service";
import { explain } from "./chat-menu";

export const mainMenu = new Menu<MyContext>("settings-main", { autoAnswer: false })
    .dynamic(async (ctx) => {
        const user_id = BigInt(ctx.from?.id || -1);
        const groups = await getAdminGroups(user_id);
        const range = new MenuRange<MyContext>();

        if (Object.keys(groups).length === 0) {
            range
                .text("Чатів не знайдено")
                .row()
                .text("?", explain(noChatsHelp(config.AUTHOR_USERNAME)))
                .row();
        } else {
            for (const key in groups) {
                range
                    .text(groups[key], async (ctx) => {
                        const refusal = await verifyGroupAdmin(ctx.api, ctx.from.id, Number(key));
                        if (refusal) {
                            ctx.answerCallbackQuery({ text: refusal, show_alert: true }).catch(
                                () => {},
                            );
                            ctx.menu.update();
                            return;
                        }
                        const rights = await getBotPermissions(ctx.api, ctx.me.id, BigInt(key));
                        if (rights.can_manage_chat) {
                            await ctx.editMessageText(`Налаштування: "${groups[key]}"\nid: ${key}`);
                            ctx.menu.nav("settings-filters");
                        } else {
                            await explain(BOT_MUST_BE_ADMIN)(ctx);
                        }
                    })
                    .row();
            }
        }

        if (await hasGroupsWithoutRights(user_id)) {
            range.text("Не бачите чат?", explain(NO_SETTINGS_RIGHTS)).row();
        }
        return range;
    })
    .url("Задонатити <3", "t.me/ua_cleaner/9")
    .row()
    .url("Додати бота в чат", (ctx) => `t.me/${ctx.me.username}?startgroup`);

/** Leads from a group to /settings in the private chat. */
export const settingsButton = new Menu<MyContext>("settings-button").url(
    "Налаштування",
    (ctx) => `tg://resolve?domain=${ctx.me.username}`,
);
