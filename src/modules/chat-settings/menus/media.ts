import { Menu } from "@grammyjs/menu";
import type { MyContext } from "../../../core/context";
import { help } from "../chat-settings.texts";
import { forSettings, switchRow } from "./chat-menu";
import { punishmentMenu, punishmentTimeMenu } from "./punishment";

export const mediaMenu = new Menu<MyContext>("settings-media", { autoAnswer: false })
    .dynamic(
        forSettings((view) => {
            switchRow(view, "Стікерпаки", "stickers", help.stickers);
            switchRow(view, "Гіфки", "gif", help.gifs);
            view.range.submenu("Покарання", "settings-media-restriction").row();
        }),
    )
    .back("🔙 Назад");

export const mediaPunishmentMenu = punishmentMenu(
    "settings-media-restriction",
    "media_restrict_type",
    "settings-media-restriction-time",
);

export const mediaPunishmentTimeMenu = punishmentTimeMenu(
    "settings-media-restriction-time",
    "media_restrict_time",
    "askAndSetUserInputMediaRestrictionTime",
);
