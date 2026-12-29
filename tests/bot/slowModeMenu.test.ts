import { describe, expect, test } from "bun:test";
import {
    buttons,
    clickButton,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    storedSettings,
    telegram,
} from "../support/bot";
import { redisStore } from "../support/fakeRedis";
import { isOn } from "./menus/menuHelpers";

/** Opens /settings in a private chat and walks to the slow mode menu of the group. */
async function openSlowModeMenu(admin: ReturnType<typeof createUser>, title: string) {
    await sendMessage({ chat: privateChat(admin), from: admin, text: "/settings" });
    const menu = telegram.lastBotMessage(admin.id);
    await clickButton(menu, title, admin);
    await clickButton(menu, "Повільний режим", admin);
    telegram.clearCalls();
    return menu;
}

describe("slow mode settings", () => {
    test("a delay switches it on and is shown", async () => {
        const owner = createUser();
        const group = await createGroup({
            title: "Book club",
            owner,
            settings: { slow_mode_minutes: 5 },
        });
        const menu = await openSlowModeMenu(owner, "Book club");
        expect(isOn(menu, "Вимк.")).toBe(true);

        await clickButton(menu, "5 хв", owner);

        expect(await storedSettings(group)).toMatchObject({
            slow_mode: true,
            slow_mode_minutes: 5,
        });
        expect(isOn(menu, "5 хв")).toBe(true);
    });

    test("turning it off frees only the waiting members of that chat", async () => {
        const owner = createUser();
        const group = await createGroup({
            title: "Book club",
            owner,
            settings: { slow_mode: true, slow_mode_minutes: 5 },
        });
        redisStore.set(`chat:${group.id}:user_slow_mode:1`, "1", 300);
        redisStore.set("chat:-1009999:user_slow_mode:1", "1", 300);
        const menu = await openSlowModeMenu(owner, "Book club");

        await clickButton(menu, "Вимк.", owner);

        expect(redisStore.keys()).toEqual(["chat:-1009999:user_slow_mode:1"]);
    });

    test("changing the notice frees nobody", async () => {
        const owner = createUser();
        const group = await createGroup({
            title: "Book club",
            owner,
            settings: { slow_mode: true, slow_mode_minutes: 5 },
        });
        redisStore.set(`chat:${group.id}:user_slow_mode:1`, "1", 300);
        const menu = await openSlowModeMenu(owner, "Book club");

        await clickButton(menu, "Писати учаснику", owner);

        expect(await storedSettings(group)).toMatchObject({ slow_mode_notification: false });
        expect(redisStore.keys()).toHaveLength(1);
    });

    test("the bot asks for a delay and saves the answer, at most one week", async () => {
        const owner = createUser();
        const group = await createGroup({
            title: "Book club",
            owner,
            settings: { slow_mode: true, slow_mode_minutes: 5 },
        });
        const menu = await openSlowModeMenu(owner, "Book club");

        await clickButton(menu, "Інше", owner);
        const question = telegram.lastBotMessage(owner.id);
        const answer = await sendMessage({
            chat: privateChat(owner),
            from: owner,
            text: "999999",
            reply_to_message: question as never,
        });

        expect(await storedSettings(group)).toMatchObject({ slow_mode_minutes: 7 * 24 * 60 });
        expect(telegram.message(owner.id, question.message_id)).toBeUndefined();
        expect(telegram.message(owner.id, answer.message_id)).toBeUndefined();
    });

    test("a former admin is refused when they press a chat button", async () => {
        const formerAdmin = createUser();
        const owner = createUser();
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [formerAdmin],
            settings: { slow_mode_minutes: 5 },
        });
        await sendMessage({ chat: privateChat(formerAdmin), from: formerAdmin, text: "/settings" });
        const menu = telegram.lastBotMessage(formerAdmin.id);

        telegram.removeMember(group.id, formerAdmin.id);
        await clickButton(menu, "Book club", formerAdmin);

        expect(telegram.payloads("answerCallbackQuery")).toContainEqual(
            expect.objectContaining({
                text: "Схоже, що ти вже не адмін в цій групі :(",
                show_alert: true,
            }),
        );
        expect(buttons(menu)).toEqual([["Додати бота в чат"]]);
    });
});
