import { describe, expect, test } from "bun:test";
import { createGroup, createUser, sendMessage, telegram, type IGroup } from "../../support/bot";
import { BLOCKED_STICKER_SET, CHANNEL_SENDER, sticker, wasDeleted } from "./content";

const SETTINGS = { cas_check: false, media_restrict_type: "off" } as const;
const channel = { id: -1_002_666_000_001, type: "channel", title: "Book news" } as const;

/** Telegram copies every post of the linked channel into the chat with this flag. */
const forwardPost = (group: IGroup) =>
    sendMessage({
        chat: group,
        from: CHANNEL_SENDER,
        sender_chat: channel,
        is_automatic_forward: true,
        ...sticker(BLOCKED_STICKER_SET),
    });

describe("posts forwarded automatically from the linked channel", () => {
    test("they stay, because the linked channel counts as an admin", async () => {
        const group = await createGroup({ owner: createUser(), linkedChannelId: channel.id, settings: SETTINGS });

        await forwardPost(group);

        expect(telegram.calls("deleteMessage")).toEqual([]);
    });

    // BUG?: src/bot.ts means to skip these posts with `bot.drop(filter)`, but without a second argument that call
    // skips nothing. So in a chat that also checks its admins, posts of its own channel are deleted.
    test("they are deleted like any other message when the chat checks admins too", async () => {
        const group = await createGroup({
            owner: createUser(),
            linkedChannelId: channel.id,
            settings: { ...SETTINGS, ignore_admins: false },
        });

        const post = await forwardPost(group);

        expect(wasDeleted(post)).toBe(true);
    });
});
