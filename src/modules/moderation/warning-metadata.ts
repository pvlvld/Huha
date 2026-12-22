import type { Message } from "@grammyjs/types";
import type { GroupTextContext } from "../../core/context";

// A warning ends with a dot that links to this URL: its buttons read from it whom and what they act on.
// Warnings already in chats carry it, so the format must not change.
function encodeMetadataURL(user_id: number, message_id: number) {
    return `https://t.me/meta?uid=${user_id}?mid=${message_id}`;
}

export function getMetadataDot(ctx: GroupTextContext) {
    return `<a href="${encodeMetadataURL(ctx.senderChat ? ctx.senderChat.id : ctx.from.id, ctx.msg.message_id)}">.</a>`;
}

/** The sender and the id of the message a warning is about. */
export function extractMetadata(warning: Message) {
    const link = (warning.caption_entities ?? warning.entities)?.at(-1);
    if (link?.type !== "text_link") return;
    const fields = Object.fromEntries(link.url.split("?").map((part) => part.split("=")));
    return { uid: Number(fields.uid), mid: Number(fields.mid) };
}
