import { Menu } from "@grammyjs/menu";
import { MyContext } from "../../../types/context";

const settings_button = new Menu<MyContext>("settings-button").url(
    "Налаштування",
    "tg://resolve?domain=ua_cleaner_bot"
);

export default settings_button;
