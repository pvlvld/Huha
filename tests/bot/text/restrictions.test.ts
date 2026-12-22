import type { Chat } from "@grammyjs/types";
import { describe, expect, test } from "bun:test";
import { createUser, sendMessage, telegram } from "../../support/bot";
import { chatWith, isDeleted, post, RUSSIAN, sentTo, UKRAINIAN } from "./helpers";

const inSeconds = (seconds: number) => Date.now() / 1000 + seconds;
const channel = { id: -1_002_555_000_004, type: "channel", title: "News" } as Chat.ChannelChat;

/** Every call that limits a member or a channel. */
const punishments = () => telegram.calls().filter((call) => /^(ban|restrict)/.test(call.method));

describe("punishment for a Russian message (ru_restrict_type)", () => {
    test("there is none by default", async () => {
        await post(RUSSIAN);
        expect(punishments()).toEqual([]);
    });

    test("mute takes away the right to write for the configured time", async () => {
        const { group, user, message } = await post(RUSSIAN, {
            ru_restrict_type: "mute",
            ru_restrict_time: 600,
        });

        expect(punishments()).toHaveLength(1);
        const [mute] = telegram.payloads("restrictChatMember");
        expect(mute).toMatchObject({ chat_id: group.id, user_id: user.id });
        expect(Object.values(mute.permissions)).not.toContain(true);
        expect(mute.permissions).toMatchObject({
            can_send_messages: false,
            can_send_photos: false,
            can_send_other_messages: false,
        });
        expect(Math.abs(mute.until_date - inSeconds(600))).toBeLessThan(5);
        expect(isDeleted(message)).toBe(true);
    });

    test("ban removes the author for the configured time", async () => {
        const { group, user } = await post(RUSSIAN, {
            ru_restrict_type: "ban",
            ru_restrict_time: 600,
        });

        expect(punishments()).toHaveLength(1);
        const [ban] = telegram.payloads("banChatMember");
        expect(ban).toMatchObject({ chat_id: group.id, user_id: user.id });
        expect(Math.abs(ban.until_date - inSeconds(600))).toBeLessThan(5);
    });

    test("captions use the text settings, not the media ones", async () => {
        await post({ caption: RUSSIAN }, { ru_restrict_type: "ban", media_restrict_type: "mute" });
        expect(punishments().map((call) => call.method)).toEqual(["banChatMember"]);
    });

    test("a member is punished even when the message is not removed", async () => {
        const { message } = await post(RUSSIAN, { ru_restrict_type: "ban", ru_remove: false });
        expect(punishments()).toHaveLength(1);
        expect(isDeleted(message)).toBe(false);
    });

    test("a clean message is never punished", async () => {
        await post(UKRAINIAN, { ru_restrict_type: "ban" });
        expect(punishments()).toEqual([]);
    });

    test.each(["mute", "ban"] as const)(
        "admins lose the message, but get no %s",
        async (ru_restrict_type) => {
            const admin = createUser();
            const group = await chatWith(
                { ignore_admins: false, ru_restrict_type },
                { admins: [admin] },
            );

            const message = await sendMessage({ chat: group, from: admin, text: RUSSIAN });

            expect(isDeleted(message)).toBe(true);
            expect(punishments()).toEqual([]);
        },
    );

    test("a channel is banned as a channel", async () => {
        const { group } = await post(
            { text: RUSSIAN, sender_chat: channel },
            { ru_restrict_type: "ban" },
        );
        expect(punishments()).toEqual([
            {
                method: "banChatSenderChat",
                payload: { chat_id: group.id, sender_chat_id: channel.id },
            },
        ]);
    });

    test("a channel is not muted, only its message is removed", async () => {
        const { message } = await post(
            { text: RUSSIAN, sender_chat: channel },
            { ru_restrict_type: "mute" },
        );
        expect(punishments()).toEqual([]);
        expect(isDeleted(message)).toBe(true);
    });

    test.each([
        ["mute", "restrictChatMember", {}],
        ["ban", "banChatMember", {}],
        ["ban", "banChatSenderChat", { sender_chat: channel }],
    ] as const)(
        "when %s fails in %s, the message is still removed",
        async (type, method, fields) => {
            telegram.fail(method, { code: 400, description: "Bad Request: not enough rights" });
            const { group, message } = await post(
                { text: RUSSIAN, ...fields },
                { ru_restrict_type: type },
            );
            expect(telegram.calls(method)).toHaveLength(1);
            expect(isDeleted(message)).toBe(true);
            expect(sentTo(group)).toHaveLength(1);
        },
    );
});
