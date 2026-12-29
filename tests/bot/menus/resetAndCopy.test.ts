import { describe, expect, test } from "bun:test";
import {
    clickButton,
    createGroup,
    createUser,
    findButton,
    pressRaw,
    shown,
    storedSettings,
    telegram,
} from "../../support/bot";
import { alerts, BACK, isOn, openMenu, ownerInMenu, toasts } from "./menuHelpers";
import { redisStore } from "../../support/fakeRedis";

const MORE = "Копіювати чи скинути";
const RESET = "Скинути";
const COPY = "Скопіювати";

describe("resetting the settings", () => {
    test("returns everything to the defaults after a confirmation", async () => {
        const { owner, group, menu } = await ownerInMenu([MORE], {
            gif: false,
            slow_mode: true,
            reply_msg: ["Перша", "Друга"],
        });

        await clickButton(menu, "Скинути все", owner);
        expect(await storedSettings(group)).toMatchObject({ gif: false });
        await clickButton(menu, RESET, owner);

        const stored = await storedSettings(group);
        expect(Object.keys(stored!)).toEqual(["reply_msg"]);
        expect(stored!.reply_msg).toEqual([expect.stringContaining("тут спілкуються")]);
        expect(toasts()).toEqual(["Скинуто"]);
        await clickButton(menu, "Спам і медіа", owner);
        expect(isOn(menu, "Видаляти ворожі гіфки")).toBe(true);
        expect(telegram.payloads("sendMessage")).toEqual([]);
    });

    test("by an admin is reported to the owner", async () => {
        const owner = createUser();
        const admin = createUser({ first_name: "Taras", last_name: "Koval" });
        await createGroup({ title: "Book club", owner, admins: [admin], settings: { gif: false } });
        const menu = await openMenu(admin, "Book club", MORE, "Скинути все");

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
        const menu = await openMenu(admin, "Book club", MORE, "Скинути все");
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
        const menu = await openMenu(admin, "Book club", MORE, "Скинути все");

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
        const menu = await openMenu(admin, "Books & <3", MORE, "Скинути все");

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
        const menu = await openMenu(admin, "Books & <3", MORE, "<Chess>");

        await clickButton(menu, COPY, admin);

        const [report] = telegram.payloads("sendMessage");
        expect(report.text).toBe(
            "Books &amp; &lt;3\n&lt;Taras встановив налаштування з чату &lt;Chess&gt;",
        );
    });
});

test.each([
    [["Скинути все"], RESET],
    [["Chess club"], COPY],
])("%p: those who wait out the old slow mode are freed", async (path, button) => {
    const owner = createUser();
    const settings = { slow_mode: true, slow_mode_minutes: 10_080 };
    const group = await createGroup({ title: "Book club", owner, settings });
    await createGroup({
        title: "Chess club",
        owner,
        settings: { ...settings, slow_mode_minutes: 1 },
    });
    redisStore.set(`chat:${group.id}:user_slow_mode:1`, "1", 604_800);
    const menu = await openMenu(owner, "Book club", MORE, ...path);

    await clickButton(menu, button, owner);

    expect(redisStore.keys()).toEqual([]);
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
        const menu = await openMenu(owner, "Book club", "Спам і медіа", BACK, MORE, "Chess club");

        await clickButton(menu, COPY, owner);

        expect(toasts()).toEqual(["Скопійовано"]);
        expect(await storedSettings(target)).toEqual({
            stickers: false,
            ru_threshold: 3,
            reply_msg: [expect.any(String)],
        });
        expect(await storedSettings(source)).toEqual({ stickers: false, ru_threshold: 3 });
        expect(telegram.payloads("sendMessage")).toEqual([]);

        await clickButton(menu, "Спам і медіа", owner);
        expect(isOn(menu, "Видаляти ворожі стікери")).toBe(false);
        expect(isOn(menu, "Видаляти ворожі гіфки")).toBe(true);
    });

    test("holds for a chat whose settings the bot had not loaded yet", async () => {
        const owner = createUser();
        const target = await createGroup({ title: "Book club", owner, settings: { gif: false } });
        await createGroup({ title: "Chess club", owner, settings: { stickers: false } });
        const menu = await openMenu(owner, "Book club", MORE, "Chess club");

        await clickButton(menu, COPY, owner);
        expect(await storedSettings(target)).toMatchObject({ stickers: false });

        await clickButton(menu, "Винятки", owner);
        await clickButton(menu, "Усі", owner);
        const stored = await storedSettings(target);
        expect(stored).toMatchObject({ stickers: false, ignore_roles: true });
        expect(stored).not.toHaveProperty("gif");
    });

    test("offers only chats of this admin", async () => {
        const admin = createUser();
        await createGroup({ title: "Book club", owner: admin, settings: { gif: false } });
        await createGroup({ title: "Foreign club", owner: createUser(), settings: { gif: false } });

        const menu = await openMenu(admin, "Book club", MORE);

        expect(findButton(menu, "Foreign club")).toBeUndefined();
        expect(findButton(menu, "Book club")).toBeUndefined();
        expect(shown(menu)).toContain("Інших чатів, які ви можете налаштувати, немає.");
    });

    test("does not take the settings of a chat the admin may not configure", async () => {
        const admin = createUser();
        const own = await createGroup({ title: "Own", owner: admin, settings: { gif: false } });
        const foreign = await createGroup({
            title: "Foreign",
            owner: createUser(),
            settings: { stickers: false },
        });
        const menu = await openMenu(admin, "Own", MORE);

        await pressRaw(menu, `st:${own.id}/act.copy:copy:${foreign.id}`, admin);

        expect(alerts()).toHaveLength(1);
        expect(await storedSettings(own)).toEqual({ gif: false });
    });

    test("by an admin is reported to the owner of the changed chat", async () => {
        const owner = createUser();
        const admin = createUser({ first_name: "Taras" });
        await createGroup({ title: "Book club", owner, admins: [admin], settings: { gif: false } });
        await createGroup({ title: "Chess club", owner: admin, settings: { stickers: false } });
        const menu = await openMenu(admin, "Book club", MORE, "Chess club");

        await clickButton(menu, COPY, admin);

        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({
                chat_id: owner.id,
                text: "Book club\nTaras встановив налаштування з чату Chess club",
                disable_notification: true,
            }),
        ]);
    });
});

test.each([
    {
        path: [MORE, "Скинути все"],
        button: RESET,
        report: "Book club\nАдмін скинув налаштування чату.",
    },
    {
        path: [MORE, "Chess club"],
        button: COPY,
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
    const menu = await openMenu(admin, "Book club", MORE, "Chess club");

    await clickButton(menu, COPY, admin);

    expect(telegram.payloads("sendMessage")).toEqual([]);
});
