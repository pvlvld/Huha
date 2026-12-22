import type { Message, User } from "@grammyjs/types";
import {
    administrator,
    BOT_USER,
    createMessage,
    createUser,
    creator,
    member,
    telegram,
    type IGroup,
    type IMessageInput,
} from "../../support/bot";
import { PRIVILEGED_CHAT_ID } from "../../support/env";

/** What the bot did in Telegram, without the requests that only read data. */
export function actions(): string[] {
    return telegram
        .calls()
        .map((call) => call.method)
        .filter((method) => !method.startsWith("get"));
}

/** Texts the bot sent to one chat, oldest first. */
export function textsTo(chat: { id: number }): string[] {
    return telegram
        .payloads("sendMessage")
        .filter((payload) => payload.chat_id === chat.id)
        .map((payload) => payload.text);
}

export function deletedIds(): number[] {
    return telegram.payloads("deleteMessage").map((payload) => payload.message_id);
}

type IRepliedMessage = NonNullable<Message["reply_to_message"]> & { from: User };

/** A message that is already in the chat, e.g. to reply to. The bot does not get an update for it. */
export function existingMessage(input: IMessageInput): IRepliedMessage {
    const message = createMessage(input);
    telegram.storeMessage(message);
    return message as IRepliedMessage;
}

/** Sender fields of an admin who writes anonymously, on behalf of the group. */
export function anonymousAdminOf(group: IGroup) {
    return { from: createUser({ is_bot: true, first_name: "Group" }), sender_chat: group };
}

/**
 * The one chat (PRIVILEGED_CHAT_ID) whose admins may use !ban, !mute and similar commands.
 * Its id is fixed and the bot caches chats by id, so the people in it are the same for the whole file.
 */
export const privileged = {
    group: { id: PRIVILEGED_CHAT_ID, type: "supergroup", title: "Privileged chat" } as IGroup,
    owner: createUser({ first_name: "Chat owner" }),
    moderator: createUser({ first_name: "Moderator" }),
    limitedAdmin: createUser({ first_name: "Limited admin" }),
    member: createUser({ first_name: "Member" }),
};

telegram.addChat({
    info: { ...privileged.group, linked_chat_id: -1_002_999_999_999 },
    members: new Map(
        [
            creator(privileged.owner),
            administrator(privileged.moderator),
            administrator(privileged.limitedAdmin, { can_restrict_members: false }),
            member(privileged.member),
            administrator(BOT_USER),
        ].map((chatMember) => [chatMember.user.id, chatMember]),
    ),
    memberCount: 10,
});
