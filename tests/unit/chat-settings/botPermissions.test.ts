import { describe, expect, setSystemTime, test } from "bun:test";
import type { ChatAdministratorRights, Message, User } from "@grammyjs/types";
import {
    administrator,
    BOT_USER,
    buttons,
    clickButton,
    createUser,
    privateChat,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
import { DEFAULT_CHAT_SETTINGS } from "../../../src/modules/chat-settings/chat-settings.defaults";
import type { ChatSettings } from "../../../src/modules/chat-settings/chat-settings.types";
import { createChat } from "../fixtures";

/** Opens the settings of a new chat and walks through its submenus. */
async function openSettings(
    path: string[],
    botRights: Partial<ChatAdministratorRights> | false,
    settings: Partial<ChatSettings> = {},
) {
    const owner = createUser();
    const chat = await createChat({ title: "Book club", owner, botRights, settings });
    await sendMessage({ chat: privateChat(owner), from: owner, text: "/settings" });
    const menu = telegram.lastBotMessage(owner.id);
    for (const label of ["Book club", ...path]) await clickButton(menu, label, owner);
    telegram.clearCalls();
    return { owner, chat, menu };
}

async function alertAfterClick(
    menu: Message,
    label: string,
    from: User,
): Promise<string | undefined> {
    telegram.clearCalls();
    await clickButton(menu, label, from);
    return telegram.payloads("answerCallbackQuery").find((payload) => payload.show_alert)?.text;
}

describe("a setting that needs a right the bot does not have", () => {
    const DELETE = "Боту потрібні права на видалення повідомлень.";
    const RESTRICT = "Боту потрібні права на обмеження учасників.";
    const INVITE = "Боту потрібні права на запрошення учасників.";

    for (const [setting, path, label, right, alert, before, after] of [
        ["ru_remove", ["російська"], "Видаляти", "can_delete_messages", DELETE, false, true],
        [
            "ru_restrict_type",
            ["російська", "Покарання"],
            "Мут",
            "can_restrict_members",
            RESTRICT,
            "off",
            "mute",
        ],
        [
            "ru_restrict_type",
            ["російська", "Покарання"],
            "Бан",
            "can_restrict_members",
            RESTRICT,
            "off",
            "ban",
        ],
        [
            "media_restrict_type",
            ["Медіа", "Покарання"],
            "Бан",
            "can_restrict_members",
            RESTRICT,
            "off",
            "ban",
        ],
        [
            "join_allow_uk",
            ["Запити"],
            "Приймати українську",
            "can_invite_users",
            INVITE,
            false,
            true,
        ],
        ["join_allow_other", ["Запити"], "Приймати інші", "can_invite_users", INVITE, false, true],
        [
            "join_decline_ru",
            ["Запити"],
            "Відхиляти російську",
            "can_invite_users",
            INVITE,
            false,
            true,
        ],
    ] as const) {
        const value = async (chat: { id: number }) =>
            ({ ...DEFAULT_CHAT_SETTINGS, ...(await storedSettings(chat)) })[setting];

        test(`${setting}, "${label}": stays as it was, and the alert names the right`, async () => {
            const { owner, chat, menu } = await openSettings(
                [...path],
                { [right]: false },
                { [setting]: before },
            );

            expect(await alertAfterClick(menu, label, owner)).toBe(alert);
            expect(await value(chat)).toBe(before);
        });

        test(`${setting}, "${label}": changes when ${right} is the only right the bot has`, async () => {
            const rights = {
                can_delete_messages: false,
                can_restrict_members: false,
                can_invite_users: false,
            };
            const botRights = { ...rights, [right]: true };
            const { owner, chat, menu } = await openSettings([...path], botRights, {
                [setting]: before,
            });

            expect(await alertAfterClick(menu, label, owner)).toBeUndefined();
            expect(await value(chat)).toBe(after);
            expect(
                buttons(menu)
                    .flat()
                    .find((text) => text.startsWith(label)),
            ).toContain("🟢");
        });
    }
});

test("the settings of a chat where the bot is not an admin do not open", async () => {
    const { owner, menu } = await openSettings([], false);

    expect(await alertAfterClick(menu, "Book club", owner)).toStartWith(
        "Бот має бути адміністратором.",
    );
    expect(buttons(menu).flat()).not.toContain("російська");
});

describe("rights granted to the bot while the menu is open", () => {
    const MINUTE = 60_000;

    async function openThenGrantRight() {
        const start = Date.now();
        setSystemTime(start);
        const opened = await openSettings(
            ["російська"],
            { can_delete_messages: false },
            { ru_remove: false },
        );
        const { chat, owner } = opened;
        telegram.addChat({
            info: chat,
            members: new Map([
                [owner.id, { status: "creator", user: owner, is_anonymous: false }],
                [BOT_USER.id, administrator(BOT_USER)],
            ]),
            memberCount: 2,
        });
        return { ...opened, wait: (minutes: number) => setSystemTime(start + minutes * MINUTE) };
    }

    test("are noticed after three minutes", async () => {
        const { menu, owner, chat, wait } = await openThenGrantRight();

        wait(2);
        expect(await alertAfterClick(menu, "Видаляти", owner)).toBeDefined();
        wait(6);
        expect(await alertAfterClick(menu, "Видаляти", owner)).toBeUndefined();
        expect(await storedSettings(chat)).not.toHaveProperty("ru_remove");
    });

    // Every check stores the cached rights again, which restarts the three minutes.
    test("are not noticed while the admin keeps trying", async () => {
        const { menu, owner, wait } = await openThenGrantRight();

        for (const minute of [2, 4, 6, 8]) {
            wait(minute);
            expect(await alertAfterClick(menu, "Видаляти", owner)).toBeDefined();
        }
    });
});
