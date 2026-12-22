import { describe, expect, test } from "bun:test";
import type { ChatSettings } from "../../../src/modules/chat-settings/chat-settings.types";
import {
    administrator,
    buttons,
    clickButton,
    createGroup,
    createUser,
    storedSettings,
    telegram,
} from "../../support/bot";
import { alerts, BACK, clickHelp, label, openMenu, ownerInMenu } from "./menuHelpers";

const FILTER = ["російська", "Налаштування фільтру"];
const EXCEPTIONS = [...FILTER, "Виключення"];

type BooleanSettings = Partial<Record<keyof ChatSettings, boolean>>;

/** Every plain on/off button: where it is, what it switches, its default, and what its "?" explains. */
const TOGGLES: {
    path: string[];
    button: string;
    setting: keyof ChatSettings;
    byDefault: boolean;
    help?: string;
}[] = [
    {
        path: ["Медіа"],
        button: "Стікерпаки",
        setting: "stickers",
        byDefault: true,
        help: "стікерпаків",
    },
    { path: ["Медіа"], button: "Гіфки", setting: "gif", byDefault: true, help: "гіфок" },
    { path: ["російська"], button: "Видаляти", setting: "ru_remove", byDefault: true },
    {
        path: FILTER,
        button: "Прийменники",
        setting: "ru_preposition",
        byDefault: false,
        help: "прийменники",
    },
    { path: FILTER, button: '"Хохол"', setting: "restrict_hohol", byDefault: false, help: "хохол" },
    {
        path: FILTER,
        button: "Трансліт",
        setting: "ru_translit",
        byDefault: false,
        help: "translit",
    },
    {
        path: EXCEPTIONS,
        button: "Текст в лапках",
        setting: "ignore_quoted",
        byDefault: true,
        help: "в лапках",
    },
    {
        path: EXCEPTIONS,
        button: "Українські літери",
        setting: "ignore_ua_letters",
        byDefault: false,
        help: "українська",
    },
    {
        path: EXCEPTIONS,
        button: 'Білоруська "Ў"',
        setting: "ignore_bel_letters",
        byDefault: false,
        help: '"Ў"',
    },
    {
        path: EXCEPTIONS,
        button: "Польські літери",
        setting: "ignore_pol_letters",
        byDefault: false,
        help: "ą, ć",
    },
    {
        path: EXCEPTIONS,
        button: "Чеські літери",
        setting: "ignore_cze_letters",
        byDefault: false,
        help: "á, č",
    },
    {
        path: EXCEPTIONS,
        button: "Переслане",
        setting: "ignore_forward",
        byDefault: true,
        help: "пересланих",
    },
    {
        path: EXCEPTIONS,
        button: "Прийменники",
        setting: "ignore_preposition_if_ua_letters",
        byDefault: false,
        help: "та українські літери",
    },
    {
        path: ["Попередження"],
        button: "Кнопки модерації",
        setting: "moderation_buttons",
        byDefault: true,
        help: '"Бан"',
    },
    {
        path: ["Запити на вступ"],
        button: "Приймати українську",
        setting: "join_allow_uk",
        byDefault: false,
    },
    {
        path: ["Запити на вступ"],
        button: "Відхиляти російську",
        setting: "join_decline_ru",
        byDefault: false,
    },
    {
        path: ["Запити на вступ"],
        button: "Приймати інші",
        setting: "join_allow_other",
        byDefault: false,
    },
];

const mark = (isOn: boolean) => (isOn ? "🟢" : "🔴");

describe("on/off buttons", () => {
    test.each(TOGGLES)(
        "$setting: the button shows, saves and reverts the state",
        async (toggle) => {
            const { path, button, setting, byDefault } = toggle;
            // An unrelated setting must survive, and the switched one is not stored yet.
            const { owner, group, menu } = await ownerInMenu(path, { slow_mode_minutes: 7 });
            expect(label(menu, button)).toEndWith(mark(byDefault));

            await clickButton(menu, button, owner);
            expect(label(menu, button)).toEndWith(mark(!byDefault));
            const changed: BooleanSettings = { [setting]: !byDefault };
            expect(await storedSettings(group)).toEqual({
                slow_mode_minutes: 7,
                reply_msg: expect.any(Array),
                ...changed,
            } as never);

            await clickButton(menu, button, owner);
            expect(label(menu, button)).toEndWith(mark(byDefault));
            expect(await storedSettings(group)).toEqual({
                slow_mode_minutes: 7,
                reply_msg: expect.any(Array),
            } as never);
        },
    );

    test.each(TOGGLES.filter((toggle) => toggle.help))(
        "$setting: the ? button explains it",
        async (toggle) => {
            const { owner, group, menu } = await ownerInMenu(toggle.path, { slow_mode_minutes: 7 });

            await clickHelp(menu, toggle.button, owner);

            expect(alerts()).toEqual([expect.stringContaining(toggle.help!)]);
            expect(await storedSettings(group)).toEqual({ slow_mode_minutes: 7 });
        },
    );

    test("the CAS check is switched off and on", async () => {
        const { owner, group, menu } = await ownerInMenu(["CAS / Спам"], { slow_mode_minutes: 7 });
        expect(label(menu, "CAS:")).toBe("CAS:  ✅");

        await clickButton(menu, "CAS:", owner);
        expect(label(menu, "CAS:")).toBe("CAS:  ❌");
        expect(await storedSettings(group)).toMatchObject({ cas_check: false });

        await clickButton(menu, "CAS:", owner);
        expect(label(menu, "CAS:")).toBe("CAS:  ✅");
        expect((await storedSettings(group))?.cas_check).toBeUndefined();
    });

    test("the explanation of CAS comes as a message, because it is too long for a pop-up", async () => {
        const { owner, menu } = await ownerInMenu(["CAS / Спам"], { gif: false });

        await clickHelp(menu, "CAS:", owner);

        expect(telegram.payloads("sendMessage")).toEqual([
            { chat_id: owner.id, text: expect.stringContaining("Combot Anti Spam") },
        ]);
    });

    test.each([
        { path: ["Запити на вступ"], row: "?", text: "запити на вступ" },
        { path: FILTER, row: "Поріг", text: "Поріг кількості / відсотку" },
    ])("the ? button of $path explains '$text'", async ({ path, row, text }) => {
        const { owner, menu } = await ownerInMenu(path, { gif: false });

        await clickHelp(menu, row, owner);

        expect(alerts()).toEqual([expect.stringContaining(text)]);
    });

    test("every submenu leads back to the section above it", async () => {
        const { owner, menu } = await ownerInMenu(EXCEPTIONS, { gif: false });

        await clickButton(menu, BACK, owner);
        expect(label(menu, "Режим фільтру")).toBeDefined();
        await clickButton(menu, BACK, owner);
        expect(label(menu, "Налаштування фільтру")).toBeDefined();
        await clickButton(menu, BACK, owner);
        expect(label(menu, "Скинути налаштування")).toBeDefined();
    });
});

describe("transliteration", () => {
    test("cannot be switched on without the dictionary", async () => {
        const { owner, group, menu } = await ownerInMenu(FILTER, { ru_vocabulary: false });

        await clickButton(menu, "Трансліт", owner);

        expect(alerts()).toEqual([expect.stringContaining("словнику")]);
        expect(await storedSettings(group)).toEqual({ ru_vocabulary: false });
    });
});

describe("filter mode", () => {
    const MODE = [...FILTER, "Режим фільтру"];
    const cases = [
        {
            name: "switching letters off also switches the dictionary off",
            before: { ru_letters: true, ru_vocabulary: true },
            button: "Літери",
            after: { ru_letters: false, ru_vocabulary: false },
        },
        {
            name: "switching letters on leaves the dictionary off",
            before: { ru_letters: false, ru_vocabulary: false },
            button: "Літери",
            after: { ru_letters: true, ru_vocabulary: false },
        },
        {
            name: "switching the dictionary on also switches letters on",
            before: { ru_letters: false, ru_vocabulary: false },
            button: "Словник",
            after: { ru_letters: true, ru_vocabulary: true },
        },
        {
            name: "switching the dictionary off keeps letters but drops transliteration",
            before: { ru_letters: true, ru_vocabulary: true, ru_translit: true },
            button: "Словник",
            after: { ru_letters: true, ru_vocabulary: false, ru_translit: false },
        },
        {
            name: "switching letters off switches the dictionary and transliteration off",
            before: { ru_letters: true, ru_vocabulary: true, ru_translit: true },
            button: "Літери",
            after: { ru_letters: false, ru_vocabulary: false, ru_translit: false },
        },
    ];

    test.each(cases)("$name", async ({ before, button, after }) => {
        const { owner, group, menu } = await ownerInMenu(MODE, before);

        await clickButton(menu, button, owner);

        // Defaults are not stored: letters and the dictionary are on by default, transliteration is off.
        const stored = {
            ru_letters: true,
            ru_vocabulary: true,
            ru_translit: false,
            ...(await storedSettings(group)),
        };
        expect(stored).toMatchObject(after);
        expect(label(menu, "Літери")).toBe(`Літери ${mark(after.ru_letters)}`);
        expect(label(menu, "Словник")).toBe(`Словник ${mark(after.ru_vocabulary)}`);
    });

    test("both modes are explained", async () => {
        const { owner, menu } = await ownerInMenu(MODE, { gif: false });

        await clickHelp(menu, "Літери", owner);
        await clickHelp(menu, "Словник", owner);

        expect(alerts()).toEqual([
            expect.stringContaining("літер"),
            expect.stringContaining("словнику"),
        ]);
    });
});

describe("whom to ignore", () => {
    const cases = [
        {
            before: { ignore_admins: true, ignore_roles: true },
            button: "Адміністратори",
            admins: false,
            roles: false,
        },
        {
            before: { ignore_admins: true, ignore_roles: false },
            button: "Адміністратори",
            admins: false,
            roles: false,
        },
        {
            before: { ignore_admins: false, ignore_roles: false },
            button: "Адміністратори",
            admins: true,
            roles: false,
        },
        {
            before: { ignore_admins: false, ignore_roles: false },
            button: "Ролі",
            admins: true,
            roles: true,
        },
        {
            before: { ignore_admins: true, ignore_roles: false },
            button: "Ролі",
            admins: true,
            roles: true,
        },
        {
            before: { ignore_admins: true, ignore_roles: true },
            button: "Ролі",
            admins: true,
            roles: false,
        },
    ];

    test.each(cases)("$before, press $button: admins $admins, roles $roles", async (example) => {
        const { owner, group, menu } = await ownerInMenu(["Ігнорування"], example.before);

        await clickButton(menu, example.button, owner);

        expect({
            ignore_admins: true,
            ignore_roles: false,
            ...(await storedSettings(group)),
        }).toMatchObject({
            ignore_admins: example.admins,
            ignore_roles: example.roles,
        });
        expect(label(menu, "Адміністратори")).toBe(`Адміністратори ${mark(example.admins)}`);
        expect(label(menu, "Ролі")).toBe(`Ролі ${mark(example.roles)}`);
    });

    test("both choices are explained", async () => {
        const { owner, menu } = await ownerInMenu(["Ігнорування"], { gif: false });

        await clickHelp(menu, "Адміністратори", owner);
        await clickHelp(menu, "Ролі", owner);

        expect(alerts()).toEqual([
            expect.stringContaining("адміністраторів з правом"),
            expect.stringContaining("всіх адміністраторів"),
        ]);
    });
});

describe("settings that need a right the bot does not have", () => {
    const CASES = [
        {
            path: ["російська"],
            button: "Видаляти",
            setting: "ru_remove",
            right: "can_delete_messages",
            alert: "видалення",
        },
        {
            path: ["Запити на вступ"],
            button: "Приймати українську",
            setting: "join_allow_uk",
            right: "can_invite_users",
            alert: "запрошення",
        },
        {
            path: ["Запити на вступ"],
            button: "Відхиляти російську",
            setting: "join_decline_ru",
            right: "can_invite_users",
            alert: "запрошення",
        },
        {
            path: ["Запити на вступ"],
            button: "Приймати інші",
            setting: "join_allow_other",
            right: "can_invite_users",
            alert: "запрошення",
        },
    ];

    test.each(CASES)(
        "$setting cannot be switched on, and the missing right is named",
        async (example) => {
            const settings = { [example.setting]: false, slow_mode_minutes: 7 };
            const { owner, group, menu } = await ownerInMenu(example.path, settings, {
                botRights: { [example.right]: false },
            });

            await clickButton(menu, example.button, owner);

            expect(alerts()).toEqual([expect.stringContaining(example.alert)]);
            expect(await storedSettings(group)).toEqual(settings);
            expect(label(menu, example.button)).toBe(`${example.button} 🔴`);
        },
    );

    test.each(CASES)("$setting can still be switched off", async (example) => {
        const { owner, menu } = await ownerInMenu(
            example.path,
            { [example.setting]: true, slow_mode_minutes: 7 },
            { botRights: { [example.right]: false } },
        );

        await clickButton(menu, example.button, owner);

        expect(label(menu, example.button)).toBe(`${example.button} 🔴`);
    });
});

describe("report to the chat owner", () => {
    test("the owner learns who changed what", async () => {
        const owner = createUser();
        const admin = createUser({ first_name: "Taras", last_name: "Koval" });
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [administrator(admin)],
            settings: { slow_mode_minutes: 7 },
        });
        const menu = await openMenu(admin, "Book club", "Медіа");

        await clickButton(menu, "Гіфки", admin);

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
        expect(await storedSettings(group)).toMatchObject({ gif: false });
    });

    test("the report names the changed setting", async () => {
        const admin = createUser();
        await createGroup({
            title: "Book club",
            owner: createUser(),
            admins: [admin],
            settings: { slow_mode_minutes: 7 },
        });
        const menu = await openMenu(admin, "Book club", "Медіа");

        await clickButton(menu, "Гіфки", admin);

        const report = telegram.payloads("sendMessage")[0].text;
        expect(report).toContain("\ngif: false\n");
    });

    test("someone who is not among the current admins is called just an admin", async () => {
        const admin = createUser({ first_name: "Taras" });
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            admins: [admin],
            settings: { slow_mode_minutes: 7 },
        });
        const menu = await openMenu(admin, "Book club", "Медіа");
        telegram.removeMember(group.id, admin.id); // the bot missed this update

        await clickButton(menu, "Гіфки", admin);

        expect(telegram.payloads("sendMessage")[0].text).toContain(
            ">Адмін</a> змінив налаштування",
        );
    });

    test("owners get no report about their own changes", async () => {
        const { owner, menu } = await ownerInMenu(["Медіа"], { slow_mode_minutes: 7 });

        await clickButton(menu, "Гіфки", owner);

        expect(telegram.payloads("sendMessage")).toEqual([]);
    });

    test("the change is saved even when the report cannot be delivered", async () => {
        const admin = createUser();
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            admins: [admin],
            settings: { slow_mode_minutes: 7 },
        });
        const menu = await openMenu(admin, "Book club", "Медіа");
        telegram.fail("sendMessage", {
            code: 403,
            description: "Forbidden: bot was blocked by the user",
        });

        await clickButton(menu, "Гіфки", admin);

        expect(await storedSettings(group)).toMatchObject({ gif: false });
        expect(buttons(menu)[1][0]).toBe("Гіфки 🔴");
    });
});
