import { logger } from "../../../core/logger";
import { Menu, MenuRange } from "@grammyjs/menu";
import { MyGroupContext } from "../../../core/context";
import { isFromAdmin } from "../../../core/permissions";
import { extractMetadata } from "../../../helpers/metadata";
import { getChatOwner } from "../../../helpers/chatSettings";
import { getChatAdmins } from "../../../helpers/chatSettings";
import { refreshChatAdmins } from "../../../helpers/getChatAdmins";
import Escape from "../../../utils/escape";

function answer(ctx: MyGroupContext, text: string, show_alert = false) {
    return ctx.answerCallbackQuery({ text, show_alert }).catch((e) => {});
}

// Admin cache may be stale (rights changed, missed update), so retry once with fresh admins
async function isModerator(ctx: MyGroupContext) {
    if (await isFromAdmin(ctx)) return true;
    return (await refreshChatAdmins(ctx.api, BigInt(ctx.chat.id))) && (await isFromAdmin(ctx));
}

async function checkAccessAndGetMetadata(ctx: MyGroupContext) {
    if (!(await isModerator(ctx))) {
        await answer(ctx, "Лише для адміністраторів з правом видалення повідомлень та бану.", true);
        return;
    }

    const metadata = ctx.msg ? extractMetadata(ctx.msg as any) : undefined;
    const uid = Number(metadata?.uid);
    const mid = Number(metadata?.mid);
    if (!uid || !mid) {
        await answer(ctx, "Не вдалось знайти дані повідомлення.", true);
        return;
    }

    return { uid, mid };
}

function removeKeyboard(ctx: MyGroupContext) {
    return ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch((e) => {});
}

const reply_moderation_menu = new Menu<MyGroupContext>("reply-moderation-menu", {
    autoAnswer: false,
}).dynamic(async (ctx) => {
    const range = new MenuRange<MyGroupContext>();
    if (!ctx.msg?.text && !ctx.msg?.caption) return range.text("Щось пішло не так").row();

    const settings = ctx.chat.settings;

    if (!settings.ru_remove) {
        range.text("Видалити", async (ctx) => {
            const metadata = await checkAccessAndGetMetadata(ctx);
            if (!metadata) return;

            const isDeleted = await ctx.api
                .deleteMessage(ctx.chat.id, metadata.mid)
                .then(() => true)
                .catch(async (e) => {
                    if (e.description?.includes("message to delete not found")) {
                        return true;
                    }
                    if (
                        e.description?.includes("not enough rights") ||
                        e.description?.includes("can't be deleted")
                    ) {
                        await answer(ctx, "У бота немає прав на видалення.", true);
                        return false;
                    }

                    logger.error(e);
                    await answer(ctx, "Щось пішло не так. Не вдалось видалити.", true);
                    return false;
                });

            if (!isDeleted) return;
            await removeKeyboard(ctx);
            await answer(ctx, "Повідомлення видалено.");
        });
    }

    if (!(settings.ru_restrict_type === "ban")) {
        range.text("Бан", async (ctx) => {
            const metadata = await checkAccessAndGetMetadata(ctx);
            if (!metadata) return;

            const isBanned = await (
                metadata.uid > 0
                    ? ctx.api.banChatMember(ctx.chat.id, metadata.uid)
                    : ctx.api.banChatSenderChat(ctx.chat.id, metadata.uid)
            )
                .then(() => true)
                .catch(async (e) => {
                    if (e.description?.includes("user is an administrator of the chat")) {
                        await answer(ctx, "Не можна забанити адміністратора чату.", true);
                        return false;
                    }
                    if (e.description?.includes("can't remove chat owner")) {
                        await answer(ctx, "Не можна забанити власника чату.", true);
                        return false;
                    }
                    if (e.description?.includes("not enough rights")) {
                        await answer(ctx, "У бота немає прав на бан.", true);
                        return false;
                    }

                    logger.error(e);
                    await answer(ctx, "Щось пішло не так. Не вдалось забанити.", true);
                    return false;
                });

            if (!isBanned) return;

            if (!ctx.chat.settings.ru_remove) {
                await ctx.api.deleteMessage(ctx.chat.id, metadata.mid).catch((e) => {});
            }
            await removeKeyboard(ctx);
            await answer(ctx, metadata.uid > 0 ? "Користувача забанено." : "Канал забанено.");

            const chat_id_bint = BigInt(ctx.chat.id);
            const owner_id = Number((await getChatOwner(ctx.api, chat_id_bint))?.id ?? 0);
            if (owner_id === 0 || owner_id === ctx.from.id) return;

            let admin_name = "Адмін";
            for (const admin of (await getChatAdmins(ctx.api, chat_id_bint)).values()) {
                if (Number(admin.id) === ctx.from.id) {
                    admin_name = admin.name;
                    break;
                }
            }

            const user_link =
                metadata.uid > 0
                    ? `<a href="tg://user?id=${metadata.uid}">користувачу</a>`
                    : `анонімному каналу`;
            await ctx.api
                .sendMessage(
                    owner_id,
                    `Чат: "${Escape.html(ctx.chat.title || String(ctx.chat.id))}"\nАдміністратор ${Escape.html(
                        admin_name,
                    )} видав бан за російську ${user_link}.`,
                    {
                        disable_notification: true,
                        link_preview_options: { is_disabled: true },
                        parse_mode: "HTML",
                    },
                )
                .catch((e) => {});
        });
    }

    return range;
});

export default reply_moderation_menu;
