import { describe, expect, test } from "bun:test";
import { clickButton, createGroup, createUser, storedSettings, telegram } from "../../support/bot";
import { alerts, BACK, label, openMenu, ownerInMenu } from "./menuHelpers";

describe("resetting the settings", () => {
    const RESET = "Скинути налаштування";

    test("returns everything to the defaults without a confirmation question", async () => {
        const { owner, group, menu } = await ownerInMenu([], {
            gif: false,
            slow_mode: true,
            reply_msg: ["Перша", "Друга"],
        });

        await clickButton(menu, RESET, owner);

        const stored = await storedSettings(group);
        expect(Object.keys(stored!)).toEqual(["reply_msg"]);
        expect(stored!.reply_msg).toEqual([expect.stringContaining("тут спілкуються")]);
        await clickButton(menu, "Медіа", owner);
        expect(label(menu, "Гіфки")).toBe("Гіфки 🟢");
        expect(telegram.payloads("sendMessage")).toEqual([]);
    });

    test("by an admin is reported to the owner", async () => {
        const owner = createUser();
        const admin = createUser({ first_name: "Taras", last_name: "Koval" });
        await createGroup({ title: "Book club", owner, admins: [admin], settings: { gif: false } });
        const menu = await openMenu(admin, "Book club");

        await clickButton(menu, RESET, admin);

        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({
                chat_id: owner.id,
                text: "Book club\nTaras Koval скинув налаштування чату.",
                disable_notification: true,
            }),
        ]);
    });

    test("of a chat that already has the defaults is not reported", async () => {
        const owner = createUser();
        const admin = createUser();
        await createGroup({
            title: "Book club",
            owner,
            admins: [admin],
            settings: { gif: true },
        });
        const menu = await openMenu(admin, "Book club");
        telegram.clearCalls();

        await clickButton(menu, RESET, admin);

        expect(telegram.payloads("sendMessage")).toEqual([]);
    });

    test("in a chat without a known owner is not reported to anyone", async () => {
        const admin = createUser();
        const group = await createGroup({
            title: "Book club",
            admins: [admin],
            settings: { gif: false },
        });
        const menu = await openMenu(admin, "Book club");

        await clickButton(menu, RESET, admin);

        expect(telegram.payloads("sendMessage")).toEqual([]);
        expect(await storedSettings(group)).not.toHaveProperty("gif");
    });

    test("names in the report are escaped for HTML", async () => {
        const owner = createUser();
        const admin = createUser({ first_name: "<Taras" });
        await createGroup({
            title: "Books & <3",
            owner,
            admins: [admin],
            settings: { gif: false },
        });
        const menu = await openMenu(admin, "Books & <3");

        await clickButton(menu, RESET, admin);

        const [report] = telegram.payloads("sendMessage");
        expect(report.parse_mode).toBe("HTML");
        expect(report.text).toBe("Books &amp; &lt;3\n&lt;Taras скинув налаштування чату.");
    });

    test("names in the report about copied settings are escaped for HTML", async () => {
        const owner = createUser();
        const admin = createUser({ first_name: "<Taras" });
        await createGroup({
            title: "Books & <3",
            owner,
            admins: [admin],
            settings: { gif: false },
        });
        await createGroup({ title: "<Chess>", owner: admin, settings: { stickers: false } });
        const menu = await openMenu(admin, "Books & <3", "Копіювати налаштування");

        await clickButton(menu, "<Chess>", admin);

        const [report] = telegram.payloads("sendMessage");
        expect(report.text).toBe(
            "Books &amp; &lt;3\n&lt;Taras встановив налаштування з чату &lt;Chess&gt;",
        );
    });
});

describe("copying settings from another chat", () => {
    test("replaces all settings of the opened chat and leaves the source alone", async () => {
        const owner = createUser();
        const target = await createGroup({
            title: "Book club",
            owner,
            settings: { gif: false, slow_mode: true },
        });
        const source = await createGroup({
            title: "Chess club",
            owner,
            settings: { stickers: false, ru_threshold: 3 },
        });
        const menu = await openMenu(owner, "Book club", "Медіа", BACK, "Копіювати налаштування");

        await clickButton(menu, "Chess club", owner);

        expect(telegram.payloads("answerCallbackQuery")).toEqual([
            expect.objectContaining({ text: "Успішно застосовано налаштування Chess club" }),
        ]);
        expect(await storedSettings(target)).toEqual({
            stickers: false,
            ru_threshold: 3,
            reply_msg: [expect.any(String)],
        });
        expect(await storedSettings(source)).toEqual({ stickers: false, ru_threshold: 3 });
        expect(telegram.payloads("sendMessage")).toEqual([]);

        await clickButton(menu, BACK, owner);
        await clickButton(menu, "Медіа", owner);
        expect(label(menu, "Стікерпаки")).toBe("Стікерпаки 🔴");
        expect(label(menu, "Гіфки")).toBe("Гіфки 🟢");
    });

    test("holds for a chat whose settings the bot had not loaded yet", async () => {
        const owner = createUser();
        const target = await createGroup({ title: "Book club", owner, settings: { gif: false } });
        await createGroup({ title: "Chess club", owner, settings: { stickers: false } });
        const menu = await openMenu(owner, "Book club", "Копіювати налаштування");

        await clickButton(menu, "Chess club", owner);
        expect(await storedSettings(target)).toMatchObject({ stickers: false });

        await clickButton(menu, BACK, owner);
        await clickButton(menu, "Ігнорування", owner);
        await clickButton(menu, "Ролі", owner);
        const stored = await storedSettings(target);
        expect(stored).toMatchObject({ stickers: false, ignore_roles: true });
        expect(stored).not.toHaveProperty("gif");
    });

    test("offers only chats of this admin", async () => {
        const admin = createUser();
        await createGroup({ title: "Book club", owner: admin, settings: { gif: false } });
        await createGroup({ title: "Foreign club", owner: createUser(), settings: { gif: false } });

        const menu = await openMenu(admin, "Book club", "Копіювати налаштування");

        expect(label(menu, "Foreign club")).toBeUndefined();
        expect(label(menu, "Book club")).toBeDefined();
    });

    test("by an admin is reported to the owner of the changed chat", async () => {
        const owner = createUser();
        const admin = createUser({ first_name: "Taras" });
        await createGroup({ title: "Book club", owner, admins: [admin], settings: { gif: false } });
        await createGroup({ title: "Chess club", owner: admin, settings: { stickers: false } });
        const menu = await openMenu(admin, "Book club", "Копіювати налаштування");

        await clickButton(menu, "Chess club", admin);

        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({
                chat_id: owner.id,
                text: "Book club\nTaras встановив налаштування з чату Chess club",
                disable_notification: true,
            }),
        ]);
    });

    test("is explained by the ? button", async () => {
        const { owner, menu } = await ownerInMenu(["Копіювати налаштування"], { gif: false });

        await clickButton(menu, "?", owner);

        expect(alerts()).toEqual([expect.stringContaining("налаштування з іншого вашого чату")]);
    });
});

test.each([
    {
        path: [],
        button: "Скинути налаштування",
        report: "Book club\nАдмін скинув налаштування чату.",
    },
    {
        path: ["Копіювати налаштування"],
        button: "Chess club",
        report: "Book club\nАдмін встановив налаштування з чату Chess club",
    },
])(
    "$button by someone who is not among the current admins is reported without a name",
    async (example) => {
        const owner = createUser();
        const admin = createUser({ first_name: "Taras" });
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [admin],
            settings: { gif: false },
        });
        await createGroup({ title: "Chess club", owner: admin, settings: { gif: false } });
        const menu = await openMenu(admin, "Book club", ...example.path);
        telegram.removeMember(group.id, admin.id); // the bot missed this update

        await clickButton(menu, example.button, admin);

        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({ chat_id: owner.id, text: example.report }),
        ]);
    },
);

test("copied settings are not reported when the chat has no known owner", async () => {
    const admin = createUser();
    await createGroup({ title: "Book club", admins: [admin], settings: { gif: false } });
    await createGroup({ title: "Chess club", owner: admin, settings: { gif: false } });
    const menu = await openMenu(admin, "Book club", "Копіювати налаштування");

    await clickButton(menu, "Chess club", admin);

    expect(telegram.payloads("sendMessage")).toEqual([]);
});
