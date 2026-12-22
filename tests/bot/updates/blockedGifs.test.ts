import { describe, expect, setSystemTime, test } from "bun:test";
import { createGroup, createUser, sendMessage, telegram } from "../../support/bot";
import { BLOCKED_GIF_ID, gif, wasDeleted } from "./content";

const NO_CAS = { cas_check: false };

describe("blocked GIFs", () => {
    test("a member's GIF is deleted and the member is muted for the configured time", async () => {
        const now = 1_900_000_000;
        setSystemTime(new Date(now * 1000));
        const member = createUser();
        const group = await createGroup({
            owner: createUser(),
            settings: { ...NO_CAS, media_restrict_time: 120 },
        });

        const message = await sendMessage({ chat: group, from: member, ...gif(BLOCKED_GIF_ID) });

        expect(wasDeleted(message)).toBe(true);
        const [mute] = telegram.payloads("restrictChatMember");
        expect(mute).toMatchObject({ chat_id: group.id, user_id: member.id });
        expect(Math.round(mute.until_date)).toBe(now + 120);
    });

    test("any other GIF stays", async () => {
        const group = await createGroup({ owner: createUser(), settings: NO_CAS });

        await sendMessage({ chat: group, from: createUser(), ...gif("harmless") });

        expect(telegram.calls("deleteMessage")).toEqual([]);
        expect(telegram.calls("restrictChatMember")).toEqual([]);
    });

    test("they stay when the chat has turned the GIF filter off", async () => {
        const group = await createGroup({
            owner: createUser(),
            settings: { ...NO_CAS, gif: false },
        });

        await sendMessage({ chat: group, from: createUser(), ...gif(BLOCKED_GIF_ID) });

        expect(telegram.calls("deleteMessage")).toEqual([]);
        expect(telegram.calls("restrictChatMember")).toEqual([]);
    });

    test("an admin may send them, unless the chat checks admins too", async () => {
        const admin = createUser();
        const relaxed = await createGroup({ admins: [admin], settings: NO_CAS });
        const strict = await createGroup({
            admins: [admin],
            settings: { ...NO_CAS, ignore_admins: false },
        });

        const kept = await sendMessage({ chat: relaxed, from: admin, ...gif(BLOCKED_GIF_ID) });
        const removed = await sendMessage({ chat: strict, from: admin, ...gif(BLOCKED_GIF_ID) });

        expect(wasDeleted(kept)).toBe(false);
        expect(wasDeleted(removed)).toBe(true);
        expect(telegram.calls("restrictChatMember")).toEqual([]);
    });

    test("a harmless caption does not let a blocked GIF through", async () => {
        const member = createUser();
        const group = await createGroup({ owner: createUser(), settings: NO_CAS });

        const message = await sendMessage({
            chat: group,
            from: member,
            caption: "ok",
            ...gif(BLOCKED_GIF_ID),
        });

        expect(wasDeleted(message)).toBe(true);
        expect(telegram.payloads("restrictChatMember")).toMatchObject([{ user_id: member.id }]);
    });

    test("a harmless GIF with a Russian caption is still checked as text", async () => {
        const group = await createGroup({ owner: createUser(), settings: NO_CAS });

        const message = await sendMessage({
            chat: group,
            from: createUser(),
            caption: "это ты",
            ...gif("harmless"),
        });

        expect(wasDeleted(message)).toBe(true);
    });

    test("a GIF that Telegram does not also describe as a document is not recognized", async () => {
        const group = await createGroup({ owner: createUser(), settings: NO_CAS });

        await sendMessage({
            chat: group,
            from: createUser(),
            animation: gif(BLOCKED_GIF_ID).animation,
        });

        expect(telegram.calls("deleteMessage")).toEqual([]);
    });
});
