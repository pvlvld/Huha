/** The "Попередження" menu: how the bot warns, and with what texts. */
import { createHash } from "node:crypto";
import { Menu, MenuRange } from "@grammyjs/menu";
import type { Api } from "grammy";
import type { MyContext } from "../../../core/context";
import {
    getChatSettings,
    getChatSettingsParam,
    updateChatSettingsParam,
} from "../chat-settings.service";
import { help, question, SOMETHING_WRONG } from "../chat-settings.texts";
import { DEFAULT_CHAT_SETTINGS } from "../chat-settings.defaults";
import { ask, chatIdOf, explain, forChat, forSettings, save, switchRow } from "./chat-menu";

export const warningMenu = new Menu<MyContext>("settings-alert", { autoAnswer: false })
    .dynamic(
        forSettings((view) => {
            const { range, chatId, settings } = view;
            const { reply_remove, reply_ttl } = DEFAULT_CHAT_SETTINGS;

            // Turning a switch off puts what depends on it back to the default.
            switchRow(
                view,
                "Надсилати",
                "reply_send",
                help.replySend,
                settings.reply_send
                    ? save(chatId, { reply_send: false, reply_remove, reply_ttl })
                    : undefined,
            );
            if (!settings.reply_send) return;

            switchRow(
                view,
                "Видаляти",
                "reply_remove",
                help.replyRemove,
                save(chatId, { reply_remove: !settings.reply_remove, reply_ttl }),
            );
            switchRow(view, "Кнопки модерації", "moderation_buttons", help.moderationButtons);
            range.submenu("Повідомлення", "settings-alert-messages").row();
            if (settings.reply_remove) {
                range.submenu("Затримка видалення", "settings-alert-ttl").row();
            }
        }),
    )
    .back("🔙 Назад");

export const warningTtlMenu = new Menu<MyContext>("settings-alert-ttl")
    .dynamic(
        forChat(async (range, chatId, ctx) => {
            range
                .text(
                    `Затримка: ${await getChatSettingsParam(ctx.api, chatId, "reply_ttl")} секунд`,
                )
                .row()
                .text("Змінити", ask("askAndSetUserInputTtl", question.ttl(chatId)))
                .row();
        }),
    )
    .back("🔙 Назад");

export const warningTextsMenu = new Menu<MyContext>("settings-alert-messages", {
    autoAnswer: false,
}).dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text(SOMETHING_WRONG).row();

    let chatId: bigint;
    try {
        chatId = chatIdOf(ctx.msg.text);
    } catch {
        return;
    }
    if (!chatId) return;

    const { reply_msg, reply_max_length, reply_max_amount } = await getChatSettings(
        ctx.api,
        chatId,
    );
    const prompt = question.reply(reply_max_length, reply_max_amount, chatId);
    const preview = (range: MenuRange<MyContext>, text: string) =>
        range.text(text, async (ctx) => {
            await Promise.all([ctx.reply(text, { parse_mode: "HTML" }), ctx.answerCallbackQuery()]);
        });

    if (reply_msg.length === 1) {
        preview(range, reply_msg[0])
            .row()
            .text("➕", ask("askAndSetUserInputReply", prompt))
            .row()
            .text("?", explain(help.replyTemplates))
            .row();
    } else {
        for (const text of reply_msg) {
            preview(range, text)
                .text({ text: "🗑", payload: textId(text) }, async (ctx) => {
                    await removeReply(ctx.api, chatId, String(ctx.match), BigInt(ctx.from.id));
                    ctx.menu.update();
                })
                .row();
        }
        if (reply_msg.length < reply_max_amount) {
            range
                .text("➕", async (ctx) => {
                    await ctx.reply(prompt, { reply_markup: { force_reply: true } });
                    await ctx.conversation.enter("askAndSetUserInputReply", { overwrite: true });
                })
                .row();
        }
    }

    range.back("🔙 Назад");
    return range;
});

// The bin carries which text it was drawn for: by the time of the click its row may hold another one.
function textId(text: string) {
    return createHash("sha1").update(text).digest("hex").slice(0, 12);
}

async function removeReply(api: Api, chatId: bigint, id: string, adminId: bigint) {
    await updateChatSettingsParam(
        api,
        chatId,
        ({ reply_msg }) => {
            const index = reply_msg.findIndex((msg) => textId(msg) === id);
            if (index < 0 || reply_msg.length <= 1) return;
            return { reply_msg: reply_msg.filter((_, i) => i !== index) };
        },
        adminId,
    );
}
