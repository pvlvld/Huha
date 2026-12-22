import { Message } from "@grammyjs/types";
import { GroupTextContext, MyContext } from "../../core/context";

const chopMetadataPart = "http://t.me/meta?";

function isHasMetadata(ctx: MyContext) {
    const meta_entity = (ctx.msg?.entities || ctx.msg?.caption_entities)?.at(-1);
    return meta_entity?.type === "text_link" && meta_entity.url.startsWith(chopMetadataPart);
}

function extractMetadata(msg: Message) {
    const metadata_entity = (msg.caption_entities ?? msg.entities!).at(-1);
    return metadata_entity?.type === "text_link" ? parseMetadata(metadata_entity.url) : undefined;
}

function parseMetadata(raw_medatada_text: string): { uid: number; mid: number } {
    let parts: string[] = [];
    // ?uid=${ctx.msg.from.id}}?mid=${ctx.msg.id}
    return raw_medatada_text
        .slice(chopMetadataPart.length)
        .split("?")
        .reduce((prev, curr) => {
            parts = curr.split("=");
            prev[parts[0]] = parts[1];
            return prev;
        }, {} as any);
}

function encodeMetadataURL(user_id: number, message_id: number) {
    return `https://t.me/meta?uid=${user_id}?mid=${message_id}`;
}

function getMetadataDot(ctx: GroupTextContext) {
    return `<a href="${encodeMetadataURL(ctx.senderChat ? ctx.senderChat.id : ctx.from.id, ctx.msg.message_id)}">.</a>`;
}

export { getMetadataDot, isHasMetadata, extractMetadata };
