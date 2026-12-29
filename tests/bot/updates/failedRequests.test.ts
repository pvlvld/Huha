import type { Message } from "@grammyjs/types";
import { describe, expect, jest, spyOn, test } from "bun:test";
import {
    BOT_USER,
    botOwner,
    clickButton,
    createGroup,
    createMessage,
    createUser,
    privateChat,
    sendMessage,
    sendUpdate,
    settle,
    telegram,
} from "../../support/bot";
import { ownerInMenu } from "../menus/menuHelpers";

const REFUSED = { code: 400, description: "Bad Request: test refusal" };

// A rejection that nobody awaits fails the test run by itself. One that is awaited reaches `bot.catch`,
// which in these tests means that the delivery of the update rejects.
describe("a refused request reaches the error handler", () => {
    test.each([
        ["approveChatJoinRequest", "uk", "join_allow_uk"],
        ["approveChatJoinRequest", "pl", "join_allow_other"],
        ["declineChatJoinRequest", "ru", "join_decline_ru"],
    ] as const)("%s for %s", async (method, language_code, setting) => {
        const user = createUser({ language_code });
        const chat = await createGroup({ settings: { [setting]: true } });
        telegram.fail(method, REFUSED);

        const delivery = sendUpdate({
            chat_join_request: { chat, from: user, user_chat_id: user.id, date: 0 },
        });
        await expect(delivery).rejects.toThrow(REFUSED.description);
    });

    test.each(["!t a слово", "!rs pack", "!мова", "!toggle -1001 cas_check"])(
        "%s",
        async (text) => {
            const group = await createGroup({ owner: createUser() });
            telegram.fail(text.startsWith("!toggle") ? "getChat" : "sendMessage", REFUSED, 5);

            await expect(sendMessage({ chat: group, from: botOwner, text })).rejects.toThrow(
                REFUSED.description,
            );
        },
    );

    test("/ru_remove", async () => {
        const owner = createUser();
        const group = await createGroup({ owner });
        // More than once: loading the admin list asks for the chat too, and gets over a failure.
        telegram.fail("getChat", REFUSED, 5);

        await expect(sendMessage({ chat: group, from: owner, text: "/ru_remove" })).rejects.toThrow(
            REFUSED.description,
        );
    });

    test("the keyboard layout fix", async () => {
        const group = await createGroup({});
        const reply_to_message = createMessage({
            chat: group,
            from: createUser(),
            text: "ghbdsn",
        }) as Message["reply_to_message"];
        telegram.fail("sendMessage", REFUSED);

        await expect(
            sendMessage({ chat: group, from: createUser(), text: "cerf", reply_to_message }),
        ).rejects.toThrow(REFUSED.description);
    });

    test("a button that asks for a value", async () => {
        const { owner, menu } = await ownerInMenu(["Попередження"], { reply_ttl: 40 });
        telegram.fail("sendMessage", REFUSED);

        await expect(clickButton(menu, "40 с", owner)).rejects.toThrow(REFUSED.description);
    });

    test("a button that shows another screen", async () => {
        const { owner, menu } = await ownerInMenu([], { reply_ttl: 40 });
        telegram.fail("editMessageText", REFUSED);

        await expect(clickButton(menu, "Попередження", owner)).rejects.toThrow(REFUSED.description);
    });

    test("the rights check of a new chat: its failure is logged", async () => {
        jest.useFakeTimers();
        const errors = spyOn(console, "error").mockImplementation(() => {});
        const group = await createGroup({ owner: createUser() });
        await sendMessage({ chat: group, from: createUser(), new_chat_members: [BOT_USER] });
        telegram.clearCalls();
        telegram.fail("getChatMember", REFUSED);

        jest.advanceTimersByTime(10_000);
        await settle();

        expect(telegram.calls("sendMessage")).toEqual([]);
        expect(String(errors.mock.calls[0]?.[0])).toContain(REFUSED.description);
        errors.mockRestore();
    });

    test("an answer in a conversation is only logged", async () => {
        const errors = spyOn(console, "error").mockImplementation(() => {});
        const { owner, menu } = await ownerInMenu(["Попередження", "Тексти"], {
            reply_msg: ["Текст"],
            reply_max_length: 3,
        });
        await clickButton(menu, "Додати текст", owner);
        const asked = telegram.lastBotMessage(owner.id);
        telegram.fail("sendMessage", REFUSED);

        await sendMessage({
            chat: privateChat(owner),
            from: owner,
            text: "задовгий",
            reply_to_message: asked as Message["reply_to_message"],
        });

        expect(errors).toHaveBeenCalled();
        errors.mockRestore();
    });
});
