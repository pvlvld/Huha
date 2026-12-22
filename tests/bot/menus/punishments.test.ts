import { describe, expect, test } from "bun:test";
import { buttons, clickButton, storedSettings } from "../../support/bot";
import { alerts, label, ownerInMenu } from "./menuHelpers";

const MENUS = [
    {
        name: "for Russian",
        path: ["російська", "Покарання"],
        type: "ru_restrict_type",
        time: "ru_restrict_time",
        byDefault: "off",
    },
    {
        name: "for media",
        path: ["Медіа", "Покарання"],
        type: "media_restrict_type",
        time: "media_restrict_time",
        byDefault: "mute",
    },
] as const;

const NO_RIGHT = { botRights: { can_restrict_members: false } };

describe.each(MENUS)("punishment $name", ({ path, type, time, byDefault }) => {
    const states = (menu: Parameters<typeof label>[0]) =>
        ["Вимкнути", "Мут", "Бан"].map((name) => label(menu, name)?.endsWith("🟢"));

    test("mute, ban and off exclude each other", async () => {
        const { owner, group, menu } = await ownerInMenu(path, { gif: false, [type]: "off" });
        const savedType = async () =>
            ({ [type]: byDefault, ...(await storedSettings(group)) })[type];
        expect(states(menu)).toEqual([true, false, false]);

        await clickButton(menu, "Мут", owner);
        expect(states(menu)).toEqual([false, true, false]);
        expect(await savedType()).toBe("mute");

        await clickButton(menu, "Бан", owner);
        expect(states(menu)).toEqual([false, false, true]);
        expect(await savedType()).toBe("ban");

        await clickButton(menu, "Вимкнути", owner);
        expect(states(menu)).toEqual([true, false, false]);
        expect(await savedType()).toBe("off");
    });

    test("pressing off when it is already off saves nothing", async () => {
        const { owner, group, menu } = await ownerInMenu(path, { gif: false, [type]: "off" });

        await clickButton(menu, "Вимкнути", owner);

        expect(await storedSettings(group)).toEqual({ gif: false, [type]: "off" });
    });

    test.each(["Мут", "Бан"])(
        "%s is refused while the bot may not restrict members",
        async (button) => {
            const { owner, group, menu } = await ownerInMenu(
                path,
                { gif: false, [type]: "off" },
                NO_RIGHT,
            );

            await clickButton(menu, button, owner);

            expect(alerts()).toEqual(["Боту потрібні права на обмеження учасників."]);
            expect(await storedSettings(group)).toEqual({ gif: false, [type]: "off" });
        },
    );

    test.each(["Мут", "Бан"])(
        "%s without that right switches an active punishment off",
        async (button) => {
            const { owner, group, menu } = await ownerInMenu(
                path,
                { gif: false, [type]: "ban" },
                NO_RIGHT,
            );

            await clickButton(menu, button, owner);

            expect(alerts()).toEqual(["Боту потрібні права на обмеження учасників."]);
            expect({ [type]: byDefault, ...(await storedSettings(group)) }).toMatchObject({
                [type]: "off",
            });
            expect(states(menu)).toEqual([true, false, false]);
        },
    );

    test("the submenu shows how long the punishment lasts", async () => {
        const { menu } = await ownerInMenu([...path, "Термін покарання"], { [time]: 90 });

        expect(buttons(menu)[0]).toEqual(["Термін: 90 секунд"]);
    });
});
