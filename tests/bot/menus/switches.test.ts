import { describe, expect, spyOn, test } from "bun:test";
import prisma from "../../../src/infra/prisma";
import type { ChatSettings } from "../../../src/modules/chat-settings/chat-settings.types";
import {
    administrator,
    BOT_USER,
    buttons,
    clickButton,
    createGroup,
    createUser,
    findButton,
    shown,
    storedSettings,
    telegram,
} from "../../support/bot";
import { alerts, BACK, isOn, openMenu, ownerInMenu, toasts } from "./menuHelpers";

const RU = ["Російська"];
const SPAM = ["Спам і медіа"];
const SKIP = ["Винятки"];
const JOIN = ["Запити на вступ"];
const GIFS = "Видаляти ворожі гіфки";

/** Every plain switch that nothing else follows: where it is, what it switches and its default. */
const SWITCHES: [string[], string, keyof ChatSettings, boolean][] = [
    [[], "Видаляти", "ru_remove", true],
    [[], "Попереджати", "reply_send", true],
    [RU, "Видаляти повідомлення", "ru_remove", true],
    [RU, "Прийменники «и», «с», «к»", "ru_preposition", false],
    [RU, "Похідні від «хохол»", "restrict_hohol", false],
    [RU, "Трансліт", "ru_translit", false],
    [["Попередження"], "Відповідати порушнику", "reply_send", true],
    [["Попередження"], "Кнопки «Бан» і «Видалити»", "moderation_buttons", true],
    [SPAM, "Банити спамерів (CAS)", "cas_check", true],
    [SPAM, "Видаляти ворожі стікери", "stickers", true],
    [SPAM, GIFS, "gif", true],
    [SKIP, "Переслані повідомлення", "ignore_forward", true],
    [SKIP, "Текст у лапках", "ignore_quoted", true],
    [SKIP, "Українські", "ignore_ua_letters", false],
    [SKIP, "Білоруська", "ignore_bel_letters", false],
    [SKIP, "Польські", "ignore_pol_letters", false],
    [SKIP, "Чеські", "ignore_cze_letters", false],
    [JOIN, "Приймати з українською", "join_allow_uk", false],
    [JOIN, "Відхиляти з російською", "join_decline_ru", false],
    [JOIN, "Приймати з іншими мовами", "join_allow_other", false],
];

describe("switches", () => {
    test.each(SWITCHES)(
        "%p, %s: %s shows, saves and reverts the state",
        async (path, button, setting, byDefault) => {
            // An unrelated setting must survive, and the switched one is not stored yet.
            const { owner, group, menu } = await ownerInMenu(path, { slow_mode_minutes: 7 });
            const untouched = { slow_mode_minutes: 7, reply_msg: expect.any(Array) };
            expect(isOn(menu, button)).toBe(byDefault);

            await clickButton(menu, button, owner);
            expect(isOn(menu, button)).toBe(!byDefault);
            expect(await storedSettings(group)).toEqual({
                ...untouched,
                [setting]: !byDefault,
            } as never);

            await clickButton(menu, button, owner);
            expect(isOn(menu, button)).toBe(byDefault);
            expect(await storedSettings(group)).toEqual(untouched as never);
            expect(toasts()).toEqual(["Збережено", "Збережено"]);
        },
    );

    test("the exception for prepositions is offered only while they are checked", async () => {
        const EXCEPTION = "Крім тексту з укр. літерами";
        const { owner, group, menu } = await ownerInMenu(RU, { gif: false });
        expect(findButton(menu, EXCEPTION)).toBeUndefined();

        await clickButton(menu, "Прийменники", owner);
        await clickButton(menu, EXCEPTION, owner);

        expect(isOn(menu, EXCEPTION)).toBe(true);
        expect(await storedSettings(group)).toMatchObject({
            ignore_preposition_if_ua_letters: true,
        });
    });

    test("every section leads back to the main screen", async () => {
        const { owner, menu } = await ownerInMenu([], { gif: false });
        for (const section of [
            "Російська",
            "Попередження",
            "Спам",
            "Повільний",
            "Винятки",
            "Запити",
            "Копіювати",
        ]) {
            await clickButton(menu, section, owner);
            await clickButton(menu, BACK, owner);
            expect(shown(menu)).toStartWith("Book club");
        }
    });
});

describe("what is checked for Russian", () => {
    const LETTERS = "Літери";
    const cases = [
        {
            name: "letters off also switches the dictionary and transliteration off",
            before: { ru_translit: true },
            button: LETTERS,
            after: [false, false, false],
        },
        {
            name: "letters on leaves the dictionary off",
            before: { ru_letters: false, ru_vocabulary: false },
            button: LETTERS,
            after: [true, false, false],
        },
        {
            name: "the dictionary on also switches letters on",
            before: { ru_letters: false, ru_vocabulary: false },
            button: "Словник",
            after: [true, true, false],
        },
        {
            name: "the dictionary off keeps letters but drops transliteration",
            before: { ru_translit: true },
            button: "Словник",
            after: [true, false, false],
        },
        {
            name: "transliteration on brings the dictionary and letters it needs",
            before: { ru_letters: false, ru_vocabulary: false },
            button: "Трансліт",
            after: [true, true, true],
        },
        {
            name: "М'яко",
            before: { ru_translit: true },
            button: "М'яко",
            after: [true, false, false],
        },
        {
            name: "Помірно",
            before: { ru_translit: true },
            button: "Помірно",
            after: [true, true, false],
        },
        {
            name: "Суворо",
            before: { ru_letters: false },
            button: "Суворо",
            after: [true, true, true],
        },
    ];

    test.each(cases)("$name", async ({ before, button, after }) => {
        const { owner, menu } = await ownerInMenu(RU, before);

        await clickButton(menu, button, owner);

        expect([LETTERS, "Словник", "Трансліт"].map((name) => isOn(menu, name))).toEqual(after);
    });

    test("the three levels show which one is on, and a set of one's own is none of them", async () => {
        const LEVELS = ["М'яко", "Помірно", "Суворо"];
        const { owner, menu } = await ownerInMenu(RU, { gif: false });
        const states = () => LEVELS.map((level) => isOn(menu, level));
        expect(states()).toEqual([false, true, false]);

        await clickButton(menu, "Похідні від «хохол»", owner);
        expect(states()).toEqual([false, false, false]);
        expect(shown(menu)).toContain("Власний набір перевірок");

        await clickButton(menu, "Суворо", owner);
        expect(states()).toEqual([false, false, true]);
    });

    test("without any check the admin is warned", async () => {
        const { owner, menu } = await ownerInMenu(RU, { gif: false });

        await clickButton(menu, LETTERS, owner);

        expect(shown(menu)).toContain("Усі перевірки вимкнено");
        await clickButton(menu, BACK, owner);
        expect(shown(menu)).toContain("Усі перевірки вимкнено");
        expect(findButton(menu, "Російська: вимкнено")).toBeDefined();
    });
});

describe("threshold", () => {
    test.each([
        ["1", "number", 1],
        ["5", "number", 5],
        ["15%", "percent", 15],
        ["50%", "percent", 50],
    ])("%s", async (button, ru_threshold_type, ru_threshold) => {
        const { owner, group, menu } = await ownerInMenu(RU, { ru_threshold: 3 });

        await clickButton(menu, button, owner);

        expect({
            ru_threshold_type: "number",
            ru_threshold: 1,
            ...(await storedSettings(group)),
        }).toMatchObject({ ru_threshold_type, ru_threshold } as never);
        expect(isOn(menu, button)).toBe(true);
        expect(isOn(menu, "3")).toBe(false);
    });

    test("a value of one's own is shown", async () => {
        const { menu } = await ownerInMenu(RU, { ru_threshold_type: "percent", ru_threshold: 25 });

        expect(shown(menu)).toContain("Реагувати від 25% слів");
        expect(findButton(menu, "25%")?.text).toBe("✓ 25%");
    });
});

describe("whom to ignore", () => {
    test.each([
        ["Модери", true, false],
        ["Усі", true, true],
        ["Жодних", false, false],
    ])("%s", async (button, ignore_admins, ignore_roles) => {
        const other = button === "Модери" ? { ignore_admins: false } : { gif: false };
        const { owner, group, menu } = await ownerInMenu(SKIP, other);

        await clickButton(menu, button, owner);

        expect({
            ignore_admins: true,
            ignore_roles: false,
            ...(await storedSettings(group)),
        }).toMatchObject({ ignore_admins, ignore_roles });
        expect(["Модери", "Усі", "Жодних"].filter((name) => isOn(menu, name))).toEqual([button]);
    });
});

describe("settings that need a right the bot does not have", () => {
    const DELETE = "Боту потрібні права на видалення повідомлень.";
    const RESTRICT = "Боту потрібні права на обмеження учасників.";
    const INVITE = "Боту потрібні права на запрошення учасників.";
    const CASES = [
        [[], "Видаляти", "ru_remove", false, true, "can_delete_messages", DELETE],
        [SPAM, GIFS, "gif", false, true, "can_delete_messages", DELETE],
        [SPAM, "Видаляти ворожі стікери", "stickers", false, true, "can_delete_messages", DELETE],
        [["Повільний"], "5 хв", "slow_mode", false, true, "can_delete_messages", DELETE],
        [SPAM, "Банити спамерів", "cas_check", false, true, "can_restrict_members", RESTRICT],
        [RU, "Мут", "ru_restrict_type", "off", "mute", "can_restrict_members", RESTRICT],
        [RU, "Бан", "ru_restrict_type", "off", "ban", "can_restrict_members", RESTRICT],
        [SPAM, "Бан", "media_restrict_type", "off", "ban", "can_restrict_members", RESTRICT],
        [JOIN, "Приймати з українською", "join_allow_uk", false, true, "can_invite_users", INVITE],
        [JOIN, "Відхиляти з рос", "join_decline_ru", false, true, "can_invite_users", INVITE],
        [JOIN, "Приймати з іншими", "join_allow_other", false, true, "can_invite_users", INVITE],
    ] as const;

    test.each(CASES)(
        "%p, %s: %s cannot be switched on, and the missing right is named",
        async (path, button, setting, before, after, right, text) => {
            const settings = { slow_mode_minutes: 7, [setting]: before };
            const { owner, group, menu } = await ownerInMenu(path, settings, {
                botRights: { [right]: false },
            });
            // Punishing needs a right only once it is on.
            if (!setting.startsWith("ru_restrict"))
                expect(shown(menu)).toContain("Боту бракує прав");

            await clickButton(menu, button, owner);
            expect(alerts()).toEqual([text]);
            expect(await storedSettings(group)).toEqual(settings);

            // Given meanwhile, the right is noticed at once. It is the only one the bot has then.
            const none = {
                can_delete_messages: false,
                can_restrict_members: false,
                can_invite_users: false,
            };
            telegram.setMember(group.id, administrator(BOT_USER, { ...none, [right]: true }));
            await clickButton(menu, button, owner);
            expect(alerts()).toEqual([text]);
            const { DEFAULT_CHAT_SETTINGS } =
                await import("../../../src/modules/chat-settings/chat-settings.defaults");
            expect({ ...DEFAULT_CHAT_SETTINGS, ...(await storedSettings(group)) }).toMatchObject({
                [setting]: after,
            });
        },
    );

    test("can still be switched off", async () => {
        const { owner, group, menu } = await ownerInMenu(
            RU,
            { ru_restrict_type: "ban", gif: false },
            { botRights: { can_delete_messages: false, can_restrict_members: false } },
        );

        await clickButton(menu, "Видаляти повідомлення", owner);
        await clickButton(menu, "Нічого", owner);

        expect(alerts()).toEqual([]);
        expect(await storedSettings(group)).toMatchObject({ ru_remove: false });
        expect(await storedSettings(group)).not.toHaveProperty("ru_restrict_type");
    });

    test("the rights are checked again on request", async () => {
        const { owner, group, menu } = await ownerInMenu(
            [],
            { gif: false },
            {
                botRights: { can_invite_users: false },
            },
        );
        const CHECK = "Перевірити права";

        await clickButton(menu, CHECK, owner);
        expect(alerts()).toEqual(["Прав ще бракує."]);

        telegram.setMember(group.id, administrator(BOT_USER));
        await clickButton(menu, CHECK, owner);
        expect(toasts()).toEqual(["Усе гаразд"]);
        expect(findButton(menu, CHECK)).toBeUndefined();
    });
});

describe("punishments", () => {
    const MENUS = [
        { path: RU, type: "ru_restrict_type", time: "ru_restrict_time" },
        { path: SPAM, type: "media_restrict_type", time: "media_restrict_time" },
    ] as const;

    test.each(MENUS)("$type: off, mute and ban exclude each other", async ({ path, type }) => {
        const { owner, menu } = await ownerInMenu(path, { [type]: "off", slow_mode_minutes: 7 });
        const TYPES = ["Нічого", "Мут", "Бан"];

        for (const button of ["Мут", "Бан", "Нічого"]) {
            await clickButton(menu, button, owner);
            expect(TYPES.filter((name) => isOn(menu, name))).toEqual([button]);
        }
        expect(findButton(menu, "Назавжди")).toBeUndefined();
    });

    test.each(MENUS)("$time: a first mute is not forever", async ({ path, type, time }) => {
        const { owner, group, menu } = await ownerInMenu(path, { [type]: "off", [time]: 0 });

        await clickButton(menu, "Мут", owner);

        expect(await storedSettings(group)).toMatchObject({ [time]: 3600 });
        expect(toasts()).toEqual(["Мут на 1 год"]);
        await clickButton(menu, "Назавжди", owner);
        expect({ [time]: 0, ...(await storedSettings(group)) }).toMatchObject({ [time]: 0 });
        expect(isOn(menu, "Назавжди")).toBe(true);
    });

    test("a time of one's own is shown", async () => {
        const { menu } = await ownerInMenu(RU, {
            ru_restrict_type: "mute",
            ru_restrict_time: 5400,
        });

        expect(findButton(menu, "1 год 30 хв")?.text).toBe("✓ 1 год 30 хв");
    });
});

describe("report to the chat owner", () => {
    async function adminChanges(button: string, path: string[]) {
        const owner = createUser();
        const admin = createUser({ first_name: "Taras", last_name: "Koval" });
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [administrator(admin)],
            settings: { slow_mode_minutes: 7 },
        });
        const menu = await openMenu(admin, "Book club", ...path);
        return { owner, admin, group, menu, press: () => clickButton(menu, button, admin) };
    }

    test("the owner learns who changed what", async () => {
        const { owner, admin, press } = await adminChanges(GIFS, SPAM);

        await press();

        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({
                chat_id: owner.id,
                parse_mode: "HTML",
                disable_notification: true,
            }),
        ]);
        const report = telegram.payloads("sendMessage")[0].text;
        expect(report).toContain(
            `<a href="tg://user?id=${admin.id}">Taras Koval</a> змінив налаштування чату Book club`,
        );
        expect(report).toContain("\ngif: false\n");
    });

    test("one report names everything that one button changed", async () => {
        const { press } = await adminChanges("Суворо", RU);

        await press();

        const reports = telegram.payloads("sendMessage");
        expect(reports).toHaveLength(1);
        expect(reports[0].text).toContain(
            "\nru_translit: true\nru_preposition: true\nrestrict_hohol: true\n",
        );
    });

    test("a button that changes nothing is not reported", async () => {
        const { group, press } = await adminChanges("Помірно", RU);

        await press();

        expect(telegram.payloads("sendMessage")).toEqual([]);
        expect(await storedSettings(group)).toEqual({ slow_mode_minutes: 7 });
    });

    test("someone who is not among the current admins is called just an admin", async () => {
        const { admin, group, press } = await adminChanges(GIFS, SPAM);
        telegram.removeMember(group.id, admin.id); // the bot missed this update

        await press();

        expect(telegram.payloads("sendMessage")[0].text).toContain(">Адмін</a> змінив");
    });

    test("owners get no report about their own changes", async () => {
        const { owner, menu } = await ownerInMenu(SPAM, { slow_mode_minutes: 7 });

        await clickButton(menu, GIFS, owner);

        expect(telegram.payloads("sendMessage")).toEqual([]);
    });

    test("the change is saved even when the report cannot be delivered", async () => {
        const { group, menu, press } = await adminChanges(GIFS, SPAM);
        telegram.fail("sendMessage", {
            code: 403,
            description: "Forbidden: bot was blocked by the user",
        });

        await press();

        expect(await storedSettings(group)).toMatchObject({ gif: false });
        expect(isOn(menu, GIFS)).toBe(false);
    });
});

test("the row of a chat's own choices never hides the others", async () => {
    const { menu } = await ownerInMenu(["Повільний"], { slow_mode: true, slow_mode_minutes: 70 });

    expect(buttons(menu).slice(0, 3)).toEqual([
        ["Вимк.", "1 хв", "5 хв", "15 хв"],
        ["1 год", "6 год", "1 день", "7 днів"],
        ["✓ 1 год 10 хв"],
    ]);
});

test("a change the database did not take is not called saved", async () => {
    const log = spyOn(console, "error").mockImplementation(() => {});
    const { owner, group, menu } = await ownerInMenu(SPAM, { slow_mode_minutes: 7 });
    const write = spyOn(prisma.group, "update").mockRejectedValue(new Error("down"));

    await clickButton(menu, GIFS, owner);
    write.mockRestore();
    log.mockRestore();

    expect(alerts()).toEqual(["Не вдалося зберегти. Спробуйте ще раз трохи згодом."]);
    expect(toasts()).toEqual([]);
    expect(isOn(menu, GIFS)).toBe(true);
    expect(await storedSettings(group)).toEqual({ slow_mode_minutes: 7 });

    await clickButton(menu, GIFS, owner);
    expect(await storedSettings(group)).toMatchObject({ gif: false });
});
