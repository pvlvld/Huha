import type { ApiError, Chat } from "@grammyjs/types";
import { type Api, type BotError, GrammyError, HttpError } from "grammy";
import config from "../config";
import { logger } from "./logger";

/** Logs a failure and tells the bot owner about it. Failures in private chats are only logged. */
export async function reportError(
    api: Api,
    error: ApiError | Error | string,
    chat?: Chat,
    callerFn_name?: string | undefined,
) {
    let errorLogMessage = getErrorLogMessage(error, chat, callerFn_name);
    if (!errorLogMessage) {
        logger.error(error);
        return;
    }
    logger.error(errorLogMessage);
    api.sendMessage(config.DADDY, errorLogMessage).catch(() => {});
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
    callerFn_name?: string | undefined,
) {
    if (chat && chat?.type === "private") return;
    let errorLogMessage = "";

    if (callerFn_name) {
        errorLogMessage += `Function: ${callerFn_name}`;
    }

    if (chat) {
        errorLogMessage += `
    Chat:
      Title: ${chat?.title}
      @${chat?.type !== "group" ? chat?.username || "-" : "-"}
      ID: ${chat?.id}\n\n`;
    }

    // Network failures have neither a code nor a description.
    errorLogMessage +=
        typeof error !== "string" && "description" in error
            ? `Error code: ${error.error_code}\nError: ${error.description}`
            : `Error: ${error}`;

    return errorLogMessage;
}
