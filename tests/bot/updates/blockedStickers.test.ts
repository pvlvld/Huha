import { describe, expect, setSystemTime, test } from "bun:test";
import {
    administrator,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    telegram,
} from "../../support/bot";
import {
    ANONYMOUS_ADMIN,
    BLOCKED_STICKER_SET,
    CHANNEL_SENDER,
    sticker,
    wasDeleted,
} from "./content";

const NO_CAS = { cas_check: false };

describe("stickers from blocked sets", () => {
    test("a member's sticker is deleted and the member is muted for a minute by default", async () => {
        const now = 1_900_000_000;
        setSystemTime(new Date(now * 1000));
        const member = createUser();
        const group = await createGroup({ owner: createUser(), settings: NO_CAS });

        const message = await sendMessage({
            chat: group,
            from: member,
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(wasDeleted(message)).toBe(true);
        const [mute, ...others] = telegram.payloads("restrictChatMember");
        expect(others).toEqual([]);
        expect(mute).toMatchObject({ chat_id: group.id, user_id: member.id });
        expect(Object.values(mute.permissions)).not.toContain(true);
        expect(mute.permissions).toMatchObject({
            can_send_messages: false,
            can_send_other_messages: false,
        });
        expect(Math.round(mute.until_date)).toBe(now + 60);
    });

    test("the mute lasts as long as the media restriction setting says, not the text one", async () => {
        const now = 1_900_000_000;
        setSystemTime(new Date(now * 1000));
        const group = await createGroup({
            owner: createUser(),
            settings: {
                ...NO_CAS,
                media_restrict_time: 3600,
                ru_restrict_type: "ban",
                ru_restrict_time: 5,
            },
        });

        await sendMessage({ chat: group, from: createUser(), ...sticker(BLOCKED_STICKER_SET) });

        expect(telegram.calls("banChatMember")).toEqual([]);
        expect(Math.round(telegram.payloads("restrictChatMember")[0].until_date)).toBe(now + 3600);
    });

    test("the member is banned instead when the chat chose bans for media", async () => {
        const now = 1_900_000_000;
        setSystemTime(new Date(now * 1000));
        const member = createUser();
        const group = await createGroup({
            owner: createUser(),
            settings: { ...NO_CAS, media_restrict_type: "ban", media_restrict_time: 600 },
        });

        const message = await sendMessage({
            chat: group,
            from: member,
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(wasDeleted(message)).toBe(true);
        expect(telegram.calls("restrictChatMember")).toEqual([]);
        const [ban] = telegram.payloads("banChatMember");
        expect(ban).toMatchObject({ chat_id: group.id, user_id: member.id });
        expect(Math.round(ban.until_date)).toBe(now + 600);
    });

    test("the sticker is only deleted when media restrictions are off", async () => {
        const group = await createGroup({
            owner: createUser(),
            settings: { ...NO_CAS, media_restrict_type: "off" },
        });

        const message = await sendMessage({
            chat: group,
            from: createUser(),
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(wasDeleted(message)).toBe(true);
        expect(telegram.calls("restrictChatMember")).toEqual([]);
        expect(telegram.calls("banChatMember")).toEqual([]);
    });

    test("the letter case of the set name does not matter", async () => {
        const group = await createGroup({ owner: createUser(), settings: NO_CAS });

        const message = await sendMessage({
            chat: group,
            from: createUser(),
            ...sticker(BLOCKED_STICKER_SET.toUpperCase()),
        });

        expect(wasDeleted(message)).toBe(true);
    });

    test.each([
        ["from another set", "friendly_cats"],
        ["whose set only contains a blocked name", `${BLOCKED_STICKER_SET}_2`],
        ["without a set", undefined],
    ])("a sticker %s stays", async (_, setName) => {
        const group = await createGroup({ owner: createUser(), settings: NO_CAS });

        await sendMessage({ chat: group, from: createUser(), ...sticker(setName) });

        expect(telegram.calls("deleteMessage")).toEqual([]);
        expect(telegram.calls("restrictChatMember")).toEqual([]);
    });

    test("a set whose name has capital letters is blocked too", async () => {
        const group = await createGroup({ owner: createUser(), settings: NO_CAS });

        const message = await sendMessage({
            chat: group,
            from: createUser(),
            ...sticker("UkrainianPigs"),
        });

        expect(wasDeleted(message)).toBe(true);
    });

    test("a blocked sticker stays when the chat has turned the sticker filter off", async () => {
        const group = await createGroup({
            owner: createUser(),
            settings: { ...NO_CAS, stickers: false },
        });

        const message = await sendMessage({
            chat: group,
            from: createUser(),
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(wasDeleted(message)).toBe(false);
    });

    test("nothing happens to stickers in a private chat with the bot", async () => {
        const user = createUser();

        await sendMessage({ chat: privateChat(user), from: user, ...sticker(BLOCKED_STICKER_SET) });

        expect(telegram.calls()).toEqual([]);
    });
});

describe("who may send blocked stickers", () => {
    test("admins may by default", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({ owner, admins: [admin], settings: NO_CAS });

        await sendMessage({ chat: group, from: owner, ...sticker(BLOCKED_STICKER_SET) });
        await sendMessage({ chat: group, from: admin, ...sticker(BLOCKED_STICKER_SET) });

        expect(telegram.calls("deleteMessage")).toEqual([]);
        expect(telegram.calls("restrictChatMember")).toEqual([]);
    });

    test("when admins are not exempt, their sticker is deleted but they are not muted", async () => {
        const admin = createUser();
        const group = await createGroup({
            owner: createUser(),
            admins: [admin],
            settings: { ...NO_CAS, ignore_admins: false },
        });

        const message = await sendMessage({
            chat: group,
            from: admin,
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(wasDeleted(message)).toBe(true);
        expect(telegram.calls("restrictChatMember")).toEqual([]);
    });

    test("an admin without moderator rights counts as a member unless the chat ignores all roles", async () => {
        const helper = createUser();
        const admins = [administrator(helper, { can_restrict_members: false })];
        const strict = await createGroup({ owner: createUser(), admins, settings: NO_CAS });
        const relaxed = await createGroup({
            owner: createUser(),
            admins,
            settings: { ...NO_CAS, ignore_roles: true },
        });

        const removed = await sendMessage({
            chat: strict,
            from: helper,
            ...sticker(BLOCKED_STICKER_SET),
        });
        const kept = await sendMessage({
            chat: relaxed,
            from: helper,
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(wasDeleted(removed)).toBe(true);
        expect(wasDeleted(kept)).toBe(false);
        expect(telegram.payloads("restrictChatMember").map((call) => call.chat_id)).toEqual([
            strict.id,
        ]);
    });

    test("an anonymous admin may", async () => {
        const group = await createGroup({ owner: createUser(), settings: NO_CAS });

        await sendMessage({
            chat: group,
            from: ANONYMOUS_ADMIN,
            sender_chat: group,
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(telegram.calls("deleteMessage")).toEqual([]);
    });

    test("the linked channel may, any other channel may not", async () => {
        const linkedChannelId = -1_002_555_000_001;
        const group = await createGroup({ owner: createUser(), linkedChannelId, settings: NO_CAS });
        const post = { chat: group, from: CHANNEL_SENDER, ...sticker(BLOCKED_STICKER_SET) };
        const channel = { type: "channel", title: "Some channel" } as const;

        const own = await sendMessage({
            ...post,
            sender_chat: { ...channel, id: linkedChannelId },
        });
        const foreign = await sendMessage({
            ...post,
            sender_chat: { ...channel, id: -1_002_555_000_002 },
        });

        expect(wasDeleted(own)).toBe(false);
        expect(wasDeleted(foreign)).toBe(true);
    });
});
