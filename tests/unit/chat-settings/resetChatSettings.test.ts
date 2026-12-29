import { expect, test } from "bun:test";
import {
    clickButton,
    createUser,
    privateChat,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
import { createChat, sentTo, writeRussian } from "../fixtures";

test("resetting a chat brings every setting back to its default", async () => {
    const owner = createUser();
    const chat = await createChat({
        title: "Book club",
        owner,
        settings: { ru_remove: false, reply_send: false, ru_threshold: 5, reply_msg: ["Own text"] },
    });
    await sendMessage({ chat: privateChat(owner), from: owner, text: "/settings" });
    const menu = telegram.lastBotMessage(owner.id);
    await clickButton(menu, "Book club", owner);
    for (const button of ["Копіювати чи скинути", "Скинути все", "Скинути"])
        await clickButton(menu, button, owner);

    const { reply_msg, ...rest } = (await storedSettings(chat))!;
    expect(rest).toEqual({});
    expect(reply_msg).toHaveLength(1);
    expect(reply_msg![0]).toContain("%REASON%");

    // One Russian word is enough again, and the standard warning is back. CAS is back as well, hence the text only.
    telegram.clearCalls();
    await writeRussian(chat);
    expect(telegram.calls("deleteMessage")).toHaveLength(1);
    expect(sentTo(chat)[0].text).toContain("Причина: «это, хорошо»");
});
