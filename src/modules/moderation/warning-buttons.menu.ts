import { logger } from "../../core/logger";
import { Menu, MenuRange } from "@grammyjs/menu";
import { MyGroupContext } from "../../core/context";
import { getChatAdmins, getChatOwner, isFromAdmin, refreshChatAdmins } from "../chats";
import { extractMetadata } from "./warning-metadata";
import {
    BAN_BUTTON_FAILED,
    CANNOT_BAN_ADMIN,
    CANNOT_BAN_OWNER,
    DELETE_FAILED,
    DELETED,
    MODERATORS_ONLY,
    NO_BAN_RIGHTS,
    NO_DELETE_RIGHTS,
    NO_METADATA,
    ownerBanReportText,
} from "./moderation.texts";

function answer(ctx: MyGroupContext, text: string, show_alert = false) {
    return ctx.answerCallbackQuery({ text, show_alert }).catch(() => {});
}

// Admin cache may be stale (rights changed, missed update), so retry once with fresh admins
async function isModerator(ctx: MyGroupContext) {
    if (await isFromAdmin(ctx)) return true;
    return (await refreshChatAdmins(ctx.api, BigInt(ctx.chat.id))) && (await isFromAdmin(ctx));
}

async function checkAccessAndGetMetadata(ctx: MyGroupContext) {
    if (!(await isModerator(ctx))) {
        await answer(ctx, MODERATORS_ONLY, true);
        return;
    }

    const metadata = ctx.msg ? extractMetadata(ctx.msg) : undefined;
    if (!metadata?.uid || !metadata.mid) {
        await answer(ctx, NO_METADATA, true);
        return;
    }

    return metadata;
}

function removeKeyboard(ctx: MyGroupContext) {
    return ctx.editMessageReplyMarkup({ reply_markup: undefined }).catch(() => {});
}

const warningButtons = new Menu<MyGroupContext>("reply-moderation-menu", {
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
                        await answer(ctx, NO_DELETE_RIGHTS, true);
                        return false;
                    }

                    logger.error(e);
                    await answer(ctx, DELETE_FAILED, true);
                    return false;
                });

            if (!isDeleted) return;
            await removeKeyboard(ctx);
            await answer(ctx, DELETED);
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
                        await answer(ctx, CANNOT_BAN_ADMIN, true);
                        return false;
                    }
                    if (e.description?.includes("can't remove chat owner")) {
                        await answer(ctx, CANNOT_BAN_OWNER, true);
                        return false;
                    }
                    if (e.description?.includes("not enough rights")) {
                        await answer(ctx, NO_BAN_RIGHTS, true);
                        return false;
                    }

                    logger.error(e);
                    await answer(ctx, BAN_BUTTON_FAILED, true);
                    return false;
                });

            if (!isBanned) return;

            if (!ctx.chat.settings.ru_remove) {
                await ctx.api.deleteMessage(ctx.chat.id, metadata.mid).catch(() => {});
            }
            await removeKeyboard(ctx);
            await answer(ctx, metadata.uid > 0 ? "Користувача забанено." : "Канал забанено.");

            const chat_id_bint = BigInt(ctx.chat.id);
            const owner_id = Number((await getChatOwner(ctx.api, chat_id_bint))?.id ?? 0);
            if (owner_id === 0 || owner_id === ctx.from.id) return;

            const admins = await getChatAdmins(ctx.api, chat_id_bint);
            const admin_name = admins.get(ctx.from.id)?.name ?? "Адмін";

            const user_link =
                metadata.uid > 0
                    ? `<a href="tg://user?id=${metadata.uid}">користувачу</a>`
                    : `анонімному каналу`;
            await ctx.api
                .sendMessage(
                    owner_id,
                    ownerBanReportText(
                        ctx.chat.title || String(ctx.chat.id),
                        admin_name,
                        user_link,
                    ),
                    {
                        disable_notification: true,
                        link_preview_options: { is_disabled: true },
                        parse_mode: "HTML",
                    },
                )
                .catch(() => {});
        });
    }

    return range;
});

export default warningButtons;
