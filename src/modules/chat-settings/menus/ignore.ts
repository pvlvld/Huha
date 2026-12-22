import { Menu } from "@grammyjs/menu";
import type { MyContext } from "../../../core/context";
import { help } from "../chat-settings.texts";
import { forSettings, save, switchRow, toggle } from "./chat-menu";

export const ignoreMenu = new Menu<MyContext>("settings-ignore", { autoAnswer: false })
    .dynamic(
        forSettings((view) => {
            const { chatId, settings } = view;
            const { ignore_admins, ignore_roles } = settings;

            // Every role includes the moderators: with roles ignored, admins are ignored too.
            switchRow(
                view,
                "Адміністратори",
                "ignore_admins",
                help.ignoreAdmins,
                ignore_admins && ignore_roles
                    ? save(chatId, { ignore_admins: false, ignore_roles: false })
                    : toggle(chatId, "ignore_admins"),
            );
            switchRow(
                view,
                "Ролі",
                "ignore_roles",
                help.ignoreRoles,
                !ignore_admins && !ignore_roles
                    ? save(chatId, { ignore_admins: true, ignore_roles: true })
                    : toggle(chatId, "ignore_roles"),
            );
        }),
    )
    .back("🔙 Назад");
