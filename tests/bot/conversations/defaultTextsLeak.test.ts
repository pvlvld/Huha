import { expect, test } from "bun:test";
import { clickButton, createGroup, createUser, shown, storedSettings } from "../../support/bot";
import { openMenu } from "../menus/menuHelpers";
import { askedFor, reply } from "./conversationHelpers";

test("a text added in a chat with default texts is saved there and appears in no other chat", async () => {
    const PATH = ["Попередження", "Тексти"];
    const { owner, group, question } = await askedFor(PATH, "Додати текст", { gif: false });
    const stranger = createUser();
    await createGroup({ title: "Chess club", owner: stranger, settings: { gif: false } });

    await reply(owner, question, { text: "Лише для книжкового клубу" });

    expect((await storedSettings(group))?.reply_msg).toEqual([
        expect.any(String),
        "Лише для книжкового клубу",
    ]);
    const strangersMenu = await openMenu(stranger, "Chess club", ...PATH);
    expect(shown(strangersMenu)).not.toContain("Лише для книжкового клубу");

    const ownersMenu = await openMenu(owner, "Book club", "Копіювати чи скинути", "Скинути все");
    await clickButton(ownersMenu, "Скинути", owner);
    expect((await storedSettings(group))?.reply_msg).toEqual([expect.any(String)]);
    expect((await storedSettings(group))?.reply_msg).not.toContain("Лише для книжкового клубу");
});
