import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import { getChatSettings, updateChatSettingsParam } from "../../../helpers/chatSettings";
import { isSettingStatusEqual, sendUserErrorIfBotHasNoPermForSetting } from "./utils";

const settings_media_restrictions = new Menu<MyContext>("settings-media-restriction")
    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
        const group_settings = await getChatSettings(ctx.api, chat_id);

        range
            .text(
                `Вимкнути ${isSettingStatusEqual(group_settings, "media_restrict_type", "off")}`,
                async (ctx) => {
                    if (group_settings.media_restrict_type !== "off") {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            {
                                media_restrict_type: "off",
                            },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    } else {
                        ctx.answerCallbackQuery();
                    }
                },
            )
            .row()
            .text(
                `Мут  ${isSettingStatusEqual(group_settings, "media_restrict_type", "mute")}`,
                async (ctx) => {
                    if (
                        await sendUserErrorIfBotHasNoPermForSetting(
                            ctx,
                            chat_id,
                            "media_restrict_type",
                        )
                    ) {
                        if (["ban", "mute"].includes(group_settings.media_restrict_type)) {
                            await updateChatSettingsParam(
                                ctx.api,
                                chat_id,
                                {
                                    media_restrict_type: "off",
                                },
                                BigInt(ctx.from.id),
                            );
                            ctx.menu.update();
                        }
                    } else {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            {
                                media_restrict_type: "mute",
                            },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    }
                },
            )
            .row()
            .text(
                `Бан  ${isSettingStatusEqual(group_settings, "media_restrict_type", "ban")}`,
                async (ctx) => {
                    if (
                        await sendUserErrorIfBotHasNoPermForSetting(
                            ctx,
                            chat_id,
                            "media_restrict_type",
                        )
                    ) {
                        if (["ban", "mute"].includes(group_settings.media_restrict_type)) {
                            await updateChatSettingsParam(
                                ctx.api,
                                chat_id,
                                {
                                    media_restrict_type: "off",
                                },
                                BigInt(ctx.from.id),
                            );
                            ctx.menu.update();
                        }
                    } else {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            {
                                media_restrict_type: "ban",
                            },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    }
                },
            )
            .row()
            .submenu("Термін покарання", "settings-media-restriction-time")
            .row();

        return range;
    })
    .back("🔙 Назад");

export default settings_media_restrictions;
