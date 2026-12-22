import { describe, expect, test } from "bun:test";
import type { ChatSettings } from "../../../src/modules/chat-settings/chat-settings.types";
import { createGroup, createUser, sendUpdate, telegram } from "../../support/bot";

type IJoinSettings = Partial<
    Pick<ChatSettings, "join_allow_uk" | "join_allow_other" | "join_decline_ru">
>;

const ALL_OFF = { join_allow_uk: false, join_allow_other: false, join_decline_ru: false };
const ALL_ON = { join_allow_uk: true, join_allow_other: true, join_decline_ru: true };

async function requestToJoin(settings: IJoinSettings, language_code: string | undefined) {
    const user = createUser({ language_code });
    const group = await createGroup({ settings: { ...ALL_OFF, ...settings } });
    await sendUpdate({
        chat_join_request: {
            chat: group,
            from: user,
            user_chat_id: user.id,
            date: Math.floor(Date.now() / 1000),
        },
    });
    const expected = [{ chat_id: group.id, user_id: user.id }];
    const approved = telegram.payloads("approveChatJoinRequest");
    const declined = telegram.payloads("declineChatJoinRequest");
    if (approved.length) expect(approved).toEqual(expected);
    if (declined.length) expect(declined).toEqual(expected);
    return approved.length ? "approved" : declined.length ? "declined" : "left to the admins";
}

describe("requests to join a chat", () => {
    test.each([
        // Interface language of the user, the only setting turned on, result.
        ["uk", "join_allow_uk", "approved"],
        ["uk", "join_allow_other", "left to the admins"],
        ["uk", "join_decline_ru", "left to the admins"],
        ["ru", "join_decline_ru", "declined"],
        ["ru", "join_allow_uk", "left to the admins"],
        ["ru", "join_allow_other", "left to the admins"],
        ["pl", "join_allow_other", "approved"],
        ["pl", "join_allow_uk", "left to the admins"],
        ["pl", "join_decline_ru", "left to the admins"],
        // Telegram omits the language when the app does not report it.
        [undefined, "join_allow_other", "approved"],
        [undefined, "join_allow_uk", "left to the admins"],
    ])("language %p with only %s on: %s", async (language, setting, result) => {
        expect(await requestToJoin({ [setting]: true }, language)).toBe(result);
    });

    test("with everything on, each language follows its own rule", async () => {
        expect(await requestToJoin(ALL_ON, "uk")).toBe("approved");
        telegram.clearCalls();
        expect(await requestToJoin(ALL_ON, "ru")).toBe("declined");
        telegram.clearCalls();
        expect(await requestToJoin(ALL_ON, "en")).toBe("approved");
    });

    test("a regional language code follows the rule of its language", async () => {
        expect(await requestToJoin(ALL_ON, "ru-RU")).toBe("declined");
        telegram.clearCalls();
        expect(await requestToJoin({ join_allow_uk: true }, "uk-UA")).toBe("approved");
    });
});
