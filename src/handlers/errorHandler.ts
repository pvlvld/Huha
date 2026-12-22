import type { ApiError, Chat } from "@grammyjs/types";
import { bot } from "../bot";
import { DADDY } from "../consts/const";

export async function errorHandler(
    error: ApiError | Error | string,
    chat?: Chat,
    callerFn_name?: string | undefined,
) {
    let errorLogMessage = getErrorLogMessage(error, chat, callerFn_name);
    if (!errorLogMessage) {
        console.error(error);
        return;
    }
    console.error(errorLogMessage);
    bot.api.sendMessage(DADDY, errorLogMessage).catch(() => {});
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
