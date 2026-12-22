import { expect, test } from "bun:test";
import { buttons, clickButton, storedSettings } from "../../support/bot";
import { ownerInMenu } from "./menuHelpers";

// The switch itself and the question about the delay: tests/bot/slowModeMenu.test.ts and tests/bot/conversations.

test("notifications about slow mode are switched off and on", async () => {
    const { owner, group, menu } = await ownerInMenu(["Повільний режим"], { slow_mode_minutes: 5 });
    expect(buttons(menu)[1]).toEqual(["Сповіщення про ⏳ режим: Увімкнено"]);

    await clickButton(menu, "Сповіщення", owner);
    expect(buttons(menu)[1]).toEqual(["Сповіщення про ⏳ режим: Вимкнено"]);
    expect(await storedSettings(group)).toMatchObject({ slow_mode_notification: false });

    await clickButton(menu, "Сповіщення", owner);
    expect(await storedSettings(group)).not.toHaveProperty("slow_mode_notification");
});

test.each([
    [0, "Затримка: Вимкнено"],
    [5, "Затримка: 5 хвилин"],
    [1440, "Затримка: день"],
])("a delay of %i minutes is shown as %p", async (slow_mode_minutes, shown) => {
    const { menu } = await ownerInMenu(["Повільний режим"], { slow_mode_minutes, gif: false });

    expect(buttons(menu)[2]).toEqual([shown]);
});
