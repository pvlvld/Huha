import { expect, test } from "bun:test";
import {
    restrictUserInSlowMode,
    isUserSlowModeRestricted,
} from "../../src/modules/moderation/slow-mode.service";
import { bot, createGroup, createUser, sendMessage, telegram } from "../support/bot";
import { describeIntegration, eventually } from "../support/integration";
import {
    getSlowModeRestrictionKey,
    getSlowModeRestrictionKeyBase,
} from "../../src/modules/chat-settings/slowModeKeys";
import redis from "../../src/infra/redis";

const ONE_WEEK_IN_MINUTES = 7 * 24 * 60;

describeIntegration("slow mode in Redis", () => {
    test("a limit applies to one person in one chat", async () => {
        const settings = { slow_mode_minutes: 5 };
        const [chat, otherChat] = [
            await createGroup({ settings }),
            await createGroup({ settings }),
        ];
        const [user, otherUser] = [createUser(), createUser()];

        await restrictUserInSlowMode(bot.api, chat.id, user.id);

        expect(await isUserSlowModeRestricted(chat.id, user.id)).toBe(true);
        expect(await isUserSlowModeRestricted(chat.id, otherUser.id)).toBe(false);
        expect(await isUserSlowModeRestricted(otherChat.id, user.id)).toBe(false);
    });

    test("the longest delay the menu accepts, one week, is stored in full", async () => {
        const chat = await createGroup({ settings: { slow_mode_minutes: ONE_WEEK_IN_MINUTES } });
        const user = createUser();

        await restrictUserInSlowMode(bot.api, chat.id, user.id);

        const seconds = await redis.ttl(getSlowModeRestrictionKey(chat.id, user.id));
        expect(seconds).toBeWithin(ONE_WEEK_IN_MINUTES * 60 - 5, ONE_WEEK_IN_MINUTES * 60 + 1);
    });

    test("a limit ends by itself, and a new one starts from the full time", async () => {
        const chat = await createGroup({ settings: { slow_mode_minutes: 5 } });
        const user = createUser();
        const key = getSlowModeRestrictionKey(chat.id, user.id);
        await restrictUserInSlowMode(bot.api, chat.id, user.id);
        await redis.expire(key, 100);

        await restrictUserInSlowMode(bot.api, chat.id, user.id);
        expect(await redis.ttl(key)).toBeWithin(295, 301);

        await redis.pexpire(key, 1);
        await Bun.sleep(20);
        expect(await isUserSlowModeRestricted(chat.id, user.id)).toBe(false);
    });

    test("a zero delay cannot be stored and restricts nobody", async () => {
        const chat = await createGroup({ settings: { slow_mode: true, slow_mode_minutes: 0 } });
        const user = createUser();

        // Callers have to check the delay first, as userHandler does.
        await expect(restrictUserInSlowMode(bot.api, chat.id, user.id)).rejects.toThrow(
            "invalid expire time",
        );
        expect(await isUserSlowModeRestricted(chat.id, user.id)).toBe(false);
    });

    test("of messages that arrive together one gets through, or one whole album", async () => {
        const settings = {
            slow_mode: true,
            slow_mode_minutes: 5,
            slow_mode_notification: false,
            cas_check: false,
        };
        const chat = await createGroup({ settings });
        const photo = [{ file_id: "photo", file_unique_id: "photo", width: 10, height: 10 }];
        const sendThree = async (
            content: { text: string } | { photo: typeof photo; media_group_id: string },
        ) => {
            telegram.clearCalls();
            const from = createUser();
            await Promise.all([1, 2, 3].map(() => sendMessage({ chat, from, ...content })));
        };
        const removed = () => telegram.calls("deleteMessage").length;

        // The album goes first: none of its items may be removed, however long the handlers take.
        await sendThree({ photo, media_group_id: "album" });
        await Bun.sleep(100);
        expect(removed()).toBe(0);

        await sendThree({ text: "Добрий день" });
        await eventually(async () => expect(removed()).toBe(2));
    });

    test("lifting the limits of a chat removes all of them, however many, and spares other chats", async () => {
        const [chat, otherChat] = [await createGroup(), await createGroup()];
        // More than one batch of the scan, which reads about 100 keys at a time.
        const restricted = redis.pipeline();
        for (let user = 1; user <= 350; user++)
            restricted.set(getSlowModeRestrictionKey(chat.id, user), "1", "EX", 60);
        await restricted.exec();
        const spared = [
            getSlowModeRestrictionKey(otherChat.id, 1),
            // The id of this chat only starts with the id of the cleared one.
            getSlowModeRestrictionKey(Number(`${chat.id}1`), 1),
            `chat:${chat.id}:something_else:1`,
        ];
        for (const key of spared) await redis.set(key, "1", "EX", 60);

        await redis.deleteKeysByPattern(`${getSlowModeRestrictionKeyBase(chat.id)}*`);

        expect(await redis.keys(`${getSlowModeRestrictionKeyBase(chat.id)}*`)).toEqual([]);
        expect(await redis.exists(...spared)).toBe(spared.length);
        await redis.unlink(...spared);
    });

    test("lifting limits in a chat without any succeeds", async () => {
        const chat = await createGroup();
        expect(
            await redis.deleteKeysByPattern(`${getSlowModeRestrictionKeyBase(chat.id)}*`),
        ).toBeUndefined();
    });
});
