import type { HearsContext } from "grammy";
import type { MyContext, MyGroupContext } from "../../core/context";
import { reportError } from "../../core/errors";
import { isReply } from "../../core/is-reply";
import { logger } from "../../core/logger";
import { parseCmdArgs } from "../../core/parse-cmd-args";
import { addRuWord, banStickerSet, parseTargetId, removeRuWord } from "../moderation";
import { DONE } from "./owner-tools.texts";

/** Bans the target and deletes everything they wrote. */
export function wipeUser(ctx: HearsContext<MyGroupContext>) {
    if (!ctx.msg.text) return;
    const targetId = parseTargetId(ctx.msg.text, ctx.msg);
    if (!targetId) return;

    // Telegram cannot delete the messages of a channel in bulk.
    const ban =
        targetId < 0
            ? ctx.api.banChatSenderChat(ctx.chat.id, targetId)
            : ctx.api.banChatMember(ctx.chat.id, targetId, {
                  until_date: 0,
                  revoke_messages: true,
              });
    ban.catch((error) => logger.error(error));
}

/** Deletes the command and the message it replies to. */
export function deleteMessage(ctx: HearsContext<MyGroupContext>) {
    ctx.deleteMessage().catch((err) => reportError(ctx.api, err, ctx.chat, deleteMessage.name));

    if (!isReply(ctx.msg)) return;
    ctx.api
        .deleteMessage(ctx.chat.id, ctx.msg.reply_to_message!.message_id)
        .catch((error) => logger.error(error));
}

/** `!rs <sticker pack link or name>`, until the restart. */
export function banStickerPack(ctx: HearsContext<MyContext>) {
    const [pack] = parseCmdArgs(ctx.txt!);
    if (!pack) return;

    banStickerSet(pack.slice(pack.lastIndexOf("/") + 1).toLocaleLowerCase());
    return ctx.reply(DONE);
}

/** `!t a <word>` adds a Russian word, `!t r <word>` removes one, until the restart. */
export function editRuWords(ctx: HearsContext<MyGroupContext>) {
    const args = parseCmdArgs(ctx.msg.text ?? "");
    if (args.length !== 2) return;

    // Messages are lowercased before the lookup.
    const word = args[1].toLowerCase();
    if (args[0] === "a") addRuWord(word);
    if (args[0] === "r") removeRuWord(word);
    return ctx.reply(DONE);
}
