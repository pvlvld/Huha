import { Menu } from "@grammyjs/menu";
import { MyContext } from "../../../types/context";

const settings_button = new Menu<MyContext>("settings-button").url(
    "Налаштування",
    (ctx) => `tg://resolve?domain=${ctx.me.username}`,
);

export default settings_button;
