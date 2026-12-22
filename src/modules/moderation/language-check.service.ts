import config from "../../config";
import type { GroupTextContext } from "../../core/context";
import { logger } from "../../core/logger";
import { prepareStringForMarkdown } from "../../core/prepare-string-for-markdown";
import { createDetector } from "../../detection";
import { MessageStats } from "../stats";
import { ruWords } from "./ru-words";
import { markColdStart, startTimer } from "./perf-metrics.service";
import { restrictMember } from "./restrict-member.service";
import { warnAndDelete } from "./warning.service";

const detect = createDetector({ words: ruWords });

/** Whether the chat's settings ask for this message to be checked. Admins are decided separately. */
export function isLanguageChecked(ctx: GroupTextContext): boolean {
    const { ru_letters, ru_remove, reply_send, ignore_forward } = ctx.chat.settings;
    return ru_letters && (ru_remove || reply_send) && !(ignore_forward && ctx.msg.forward_origin);
}

/** Punishes, warns and deletes if the lowercased `text` is Russian. None of it is waited for. */
export function removeRussian(ctx: GroupTextContext, text: string): boolean {
    markColdStart("first message checked");
    const stopTimer = startTimer();
    const verdict = detect(text, ctx.chat.settings);
    stopTimer();
    if (!verdict.isRussian) return false;

    restrictMember(ctx);
    warnAndDelete(ctx, verdict.words).catch((e) =>
        logger.error("Can`t warn about a removed message", e),
    );
    MessageStats.countDeletedMessage();
    reportRemoval(ctx, verdict.text, verdict.words);
    return true;
}

/** To the log and to the bot owner. */
function reportRemoval(ctx: GroupTextContext, text: string, words: string[]) {
    const report = `
  Deleted Message:

  Chat:
    Title: ${ctx.chat.title}
    @${ctx.chat.type !== "group" ? ctx.chat?.username : "-"}
    ID: [${ctx.chat.id}](t.me/c/${Math.sign(ctx.chat.id) ? ctx.chat.id.toString().slice(4) : ctx.chat.id})

  From:
    Name: [${ctx.from.full_name}](tg://user?id=${ctx.from.id})
    Tag: @${ctx.from?.username ?? "-"}
    ID: ${ctx.from.id}

  Message:
    ${text}
  Reason: ${words.join(", ")}`;

    logger.info(report);
    ctx.api
        .sendMessage(config.DADDY, prepareStringForMarkdown(report), {
            parse_mode: "Markdown",
        })
        .catch(() => logger.error("Can`t send deleted message log"));
}
