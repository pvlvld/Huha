import type { Animation, ChatMember, ChatMemberUpdated, Document, Message, Sticker, User } from "@grammyjs/types";
import { RU_GIFS } from "../../../src/consts/restricted.gifs";
import { RU_STICKERS } from "../../../src/consts/restricted.stickers";
import { createUser, sendUpdate, telegram, type IGroup } from "../../support/bot";

/** Message content and updates shared by the tests of non-command updates. */

export const BLOCKED_STICKER_SET = RU_STICKERS[0];
export const BLOCKED_GIF_ID = RU_GIFS[0];

export function sticker(setName: string | undefined): Pick<Message.StickerMessage, "sticker"> {
    const file = { file_id: "sticker-file", file_unique_id: "sticker-unique", width: 512, height: 512 };
    return {
        sticker: { ...file, type: "regular", is_animated: false, is_video: false, set_name: setName } as Sticker,
    };
}

/** Telegram describes a GIF twice: as an animation and, for old clients, as a document. */
export function gif(uniqueId: string): { animation: Animation; document: Document } {
    const file = { file_id: "gif-file", file_unique_id: uniqueId };
    return { animation: { ...file, width: 320, height: 240, duration: 2 }, document: { ...file } };
}

export const photo = {
    photo: [{ file_id: "photo-file", file_unique_id: "photo-unique", width: 90, height: 90 }],
};

/** A name from the fake block list in tests/support/env.ts. */
export const createBannedPerson = (): User => createUser({ first_name: "Bad", last_name: "Name" });

/** What Telegram shows as the sender of anonymous admins and of channels. */
export const ANONYMOUS_ADMIN: User = {
    id: 300_000_001,
    is_bot: true,
    first_name: "Group",
    username: "SharedAnonymousBot",
};
export const CHANNEL_SENDER: User = {
    id: 300_000_002,
    is_bot: true,
    first_name: "Channel",
    username: "SharedChannelBot",
};

/** Somebody's role in the chat changes. `kind` tells whether it is about the bot itself. */
export async function changeMember(
    chat: IGroup,
    from: User,
    before: ChatMember,
    after: ChatMember,
    kind: "chat_member" | "my_chat_member" = "chat_member",
): Promise<void> {
    const change: ChatMemberUpdated = {
        chat: { ...chat },
        from: { ...from },
        date: Math.floor(Date.now() / 1000),
        old_chat_member: structuredClone(before),
        new_chat_member: structuredClone(after),
    };
    await sendUpdate({ [kind]: change });
}

export const left = (user: User): ChatMember => ({ status: "left", user });
export const kicked = (user: User): ChatMember => ({ status: "kicked", user, until_date: 0 });

export const wasDeleted = (message: Message): boolean =>
    telegram
        .payloads("deleteMessage")
        .some((call) => call.chat_id === message.chat.id && call.message_id === message.message_id);
