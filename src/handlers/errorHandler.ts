import type { ApiError, Chat } from "@grammyjs/types";
import { bot } from "../bot";
import { DADDY } from "../consts/const";

export async function errorHandler(error: ApiError | string, chat?: Chat, callerFn_name?: string | undefined) {
    let errorLogMessage = getErrorLogMessage(error, chat, callerFn_name);
    if (!errorLogMessage) {
        console.error(error);
        return;
    }
    console.error(errorLogMessage);
    bot.api.sendMessage(DADDY, errorLogMessage).catch(() => {});
}

function getErrorLogMessage(error: ApiError | string, chat?: Chat, callerFn_name?: string | undefined) {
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

    errorLogMessage +=
        typeof error === "string" ? `Error: ${error}` : `Error code: ${error.error_code}\nError: ${error.description}`;

    return errorLogMessage;
}
