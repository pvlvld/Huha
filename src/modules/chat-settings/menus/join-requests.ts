import { Menu } from "@grammyjs/menu";
import type { MyContext } from "../../../core/context";
import { help } from "../chat-settings.texts";
import { alertIfBotLacksRight, explain, forSettings, mark, toggle } from "./chat-menu";

const SWITCHES = [
    ["Приймати українську", "join_allow_uk"],
    ["Відхиляти російську", "join_decline_ru"],
    ["Приймати інші", "join_allow_other"],
] as const;

export const joinRequestsMenu = new Menu<MyContext>("settings-joinRequests", {
    autoAnswer: false,
}).dynamic(
    forSettings(({ range, chatId, settings }) => {
        for (const [label, key] of SWITCHES) {
            range
                .text(`${label} ${mark(settings[key])}`, async (ctx) => {
                    // Without the right a switch can only be turned off.
                    if ((await alertIfBotLacksRight(ctx, chatId, key)) && !settings[key]) return;
                    await toggle(chatId, key)(ctx);
                })
                .row();
        }
        range.text("?", explain(help.joinRequests)).row().back("🔙 Назад");
    }),
);
