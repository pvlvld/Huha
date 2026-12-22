import { expect, test } from "bun:test";
import { buttons, clickButton, createGroup, createUser, storedSettings } from "../../support/bot";
import { openMenu } from "../menus/menuHelpers";
import { askedFor, reply } from "./conversationHelpers";

// Keep this test alone in its file: it changes the default settings of the running bot.
test("a text added in a chat with default texts appears in every other chat with default texts", async () => {
    // BUG?: the new text is pushed into the array of DEFAULT_CHAT_SETTINGS itself, not into a copy. Until a restart
    // it is a default for all chats, and resetting the settings does not remove it.
    const PATH = ["Попередження", "Повідомлення"];
    const { owner, group, question } = await askedFor(PATH, "➕", { gif: false });
    const stranger = createUser();
    await createGroup({ title: "Chess club", owner: stranger, settings: { gif: false } });

    await reply(owner, question, { text: "Лише для книжкового клубу" });

    expect((await storedSettings(group))?.reply_msg).toEqual([expect.any(String), "Лише для книжкового клубу"]);
    const strangersMenu = await openMenu(stranger, "Chess club", ...PATH);
    expect(buttons(strangersMenu)[1]).toEqual(["Лише для книжкового клубу", "🗑"]);

    const ownersMenu = await openMenu(owner, "Book club");
    await clickButton(ownersMenu, "Скинути налаштування", owner);
    expect((await storedSettings(group))?.reply_msg).toContain("Лише для книжкового клубу");
});
