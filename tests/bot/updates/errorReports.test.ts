import { describe, expect, test } from "bun:test";
import { botOwner, createGroup, createUser, sendMessage, telegram } from "../../support/bot";
import { BLOCKED_GIF_ID, BLOCKED_STICKER_SET, gif, sticker, wasDeleted } from "./content";
import { collectReports } from "../../support/logs";

const SETTINGS = { cas_check: false, media_restrict_type: "off" } as const;
const CANNOT_DELETE = { code: 400, description: "Bad Request: message can't be deleted" };

describe("failed requests are logged, not sent to the bot owner", () => {
    test.each([
        ["sticker", sticker(BLOCKED_STICKER_SET)],
        ["GIF", gif(BLOCKED_GIF_ID)],
    ])(
        "a blocked %s that cannot be deleted is reported with the chat and the reason",
        async (_, content) => {
            const reports = collectReports();
            const group = await createGroup({
                title: "Book club",
                username: "book_club_example",
                owner: createUser(),
                settings: SETTINGS,
            });
            telegram.fail("deleteMessage", CANNOT_DELETE);

            await sendMessage({ chat: group, from: createUser(), ...content });

            expect(
                telegram.payloads("sendMessage").filter((c) => c.chat_id === botOwner.id),
            ).toEqual([]);
            expect(reports()).toHaveLength(1);
            for (const part of [
                "Title: Book club",
                "@book_club_example",
                `ID: ${group.id}`,
                "Error code: 400",
                "Error: Bad Request: message can't be deleted",
            ]) {
                expect(reports()[0]).toContain(part);
            }
        },
    );

    test("a chat without a username is reported with a dash", async () => {
        const reports = collectReports();
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            settings: SETTINGS,
        });
        telegram.fail("deleteMessage", CANNOT_DELETE);

        await sendMessage({ chat: group, from: createUser(), ...sticker(BLOCKED_STICKER_SET) });

        expect(telegram.payloads("sendMessage").filter((c) => c.chat_id === botOwner.id)).toEqual(
            [],
        );
        expect(reports()[0]).toMatch(/Title: Book club\n\s*@-\n/);
    });

    test("a failed lookup of the linked channel is reported, and the message is still checked", async () => {
        const reports = collectReports();
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });
        // The first message makes the bot load the admins, so that the next request for the chat is the lookup.
        await sendMessage({ chat: group, from: owner, text: "ok" });
        telegram.fail("getChat", { code: 400, description: "Bad Request: chat is unavailable" });

        const sender_chat = { id: -1_003_000_000_099, type: "channel", title: "News" } as const;
        const post = {
            chat: group,
            from: createUser(),
            sender_chat,
            ...sticker(BLOCKED_STICKER_SET),
        };
        const first = await sendMessage(post);
        const second = await sendMessage(post);

        expect(telegram.payloads("sendMessage").filter((c) => c.chat_id === botOwner.id)).toEqual(
            [],
        );
        expect(reports()).toHaveLength(1);
        expect(reports()[0]).toContain("Error: Bad Request: chat is unavailable");
        expect([first, second].map(wasDeleted)).toEqual([true, true]);
    });

    test("a lost connection is reported with the failed request", async () => {
        const reports = collectReports();
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            settings: { cas_check: false, moderation_buttons: false },
        });
        // The explanation for the chat and the copy of the message for the bot owner.
        telegram.fail("sendMessage", "network", 2);

        await sendMessage({ chat: group, from: createUser(), text: "ыыы" });

        expect(telegram.payloads("sendMessage").filter((c) => c.chat_id === botOwner.id)).toEqual(
            [],
        );
        expect(reports()).toHaveLength(1);
        expect(reports()[0]).toContain("Title: Book club");
        expect(reports()[0]).toContain(
            "Error: HttpError: Network request for 'sendMessage' failed!",
        );
        expect(reports()[0]).not.toContain("undefined");
    });
});
