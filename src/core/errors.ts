import type { ApiError, Chat } from "@grammyjs/types";
import { type BotError, GrammyError, HttpError } from "grammy";
import { logger } from "./logger";

/** Logs a failure with the chat it happened in. In private chats only the error itself. */
export function reportError(
    error: ApiError | Error | string,
    chat?: Chat,
    caller?: string | undefined,
) {
    logger.error(getErrorLogMessage(error, chat, caller) || error);
}

/** For `bot.catch`: what nobody else handled. */
export function handleBotError(err: BotError) {
    logger.error(`Error while handling update ${err.ctx.update.update_id}:`);
    const e = err.error;
    if (e instanceof GrammyError) {
        logger.error("Error in request:", e.description);
    } else if (e instanceof HttpError) {
        logger.error("Could not contact Telegram:", e);
    } else {
        logger.error("Unknown error:", e);
    }
}

function getErrorLogMessage(
    error: ApiError | Error | string,
    chat?: Chat,
    caller?: string | undefined,
) {
    if (chat?.type === "private") return;
    let errorLogMessage = "";

    if (caller) {
        errorLogMessage += `Function: ${caller}`;
    }

    if (chat) {
        errorLogMessage += `
    Chat:
      Title: ${chat.title}
      @${chat.type !== "group" ? chat.username || "-" : "-"}
      ID: ${chat.id}\n\n`;
    }

    // Network failures have neither a code nor a description.
    errorLogMessage +=
        typeof error !== "string" && "description" in error
            ? `Error code: ${error.error_code}\nError: ${error.description}`
            : `Error: ${error}`;

    return errorLogMessage;
}
