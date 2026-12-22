/** The settings menus and how they nest. */
import { casMenu } from "./cas";
import { copyMenu } from "./copy";
import { filtersMenu } from "./filters";
import { ignoreMenu } from "./ignore";
import { joinRequestsMenu } from "./join-requests";
import { mainMenu } from "./main";
import { mediaMenu, mediaPunishmentMenu, mediaPunishmentTimeMenu } from "./media";
import {
    exceptionsMenu,
    filterMenu,
    filterModeMenu,
    russianMenu,
    russianPunishmentMenu,
    russianPunishmentTimeMenu,
    thresholdMenu,
} from "./russian";
import { slowModeMenu } from "./slow-mode";
import { warningMenu, warningTextsMenu, warningTtlMenu } from "./warnings";

mainMenu.register(filtersMenu);
for (const section of [
    russianMenu,
    warningMenu,
    mediaMenu,
    joinRequestsMenu,
    ignoreMenu,
    copyMenu,
    slowModeMenu,
    casMenu,
]) {
    filtersMenu.register(section);
}
mediaMenu.register(mediaPunishmentMenu);
mediaPunishmentMenu.register(mediaPunishmentTimeMenu);
warningMenu.register(warningTtlMenu);
warningMenu.register(warningTextsMenu);
russianMenu.register(filterMenu);
russianMenu.register(russianPunishmentMenu);
russianPunishmentMenu.register(russianPunishmentTimeMenu);
filterMenu.register(filterModeMenu);
filterMenu.register(thresholdMenu);
filterMenu.register(exceptionsMenu);

export { mainMenu, settingsButton } from "./main";
