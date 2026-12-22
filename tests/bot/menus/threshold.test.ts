import { describe, expect, test } from "bun:test";
import { buttons, clickButton, storedSettings } from "../../support/bot";
import { label, ownerInMenu } from "./menuHelpers";

const PATH = ["російська", "Налаштування фільтру", "Поріг"];
const DEFAULTS = { ru_threshold: 1, ru_threshold_type: "number" };

describe("threshold of Russian words", () => {
    test.each([1, 2, 3, 4, 5])(
        "the button %i sets that number of words and is marked",
        async (amount) => {
            // Start from another value, so that every press changes something.
            const { owner, group, menu } = await ownerInMenu(PATH, {
                ru_threshold: amount === 5 ? 4 : 5,
            });

            await clickButton(menu, String(amount), owner);

            expect({ ...DEFAULTS, ...(await storedSettings(group)) }).toMatchObject({
                ...DEFAULTS,
                ru_threshold: amount,
            });
            expect(buttons(menu)[1]).toEqual(
                [1, 2, 3, 4, 5].map((n) => (n === amount ? `${n} 🟢` : `${n}`)),
            );
        },
    );

    test("switching to percent starts from 15 percent, and back from one word", async () => {
        const { owner, group, menu } = await ownerInMenu(PATH, { ru_threshold: 4 });
        expect(label(menu, "Кількість")).toBe("Кількість 🟢/ Відсоток");

        await clickButton(menu, "Кількість", owner);
        expect(await storedSettings(group)).toMatchObject({
            ru_threshold_type: "percent",
            ru_threshold: 15,
        });
        expect(buttons(menu).slice(0, 3)).toEqual([
            ["Кількість / Відсоток 🟢"],
            ["Поріг: 15%"],
            ["Змінити"],
        ]);

        await clickButton(menu, "Кількість", owner);
        expect({ ...DEFAULTS, ...(await storedSettings(group)) }).toMatchObject(DEFAULTS);
        expect(label(menu, "1")).toBe("1 🟢");
    });
});
