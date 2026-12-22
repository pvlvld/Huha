import { expect, test } from "bun:test";
import {
    botOwner,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    storedSettings,
} from "../../support/bot";
import { actions } from "./helpers";

// Permissions and the usual case are covered in tests/bot/toggleSetting.test.ts.

test.each([
    ["without arguments", () => "!toggle"],
    ["without a setting", (id: number) => `!toggle ${id}`],
    ["with an unknown setting", (id: number) => `!toggle ${id} no_such_setting`],
])("!toggle %s changes nothing", async (_, text) => {
    const group = await createGroup({ owner: createUser(), settings: { gif: false } });
    await sendMessage({ chat: group, from: botOwner, text: text(group.id) });
    expect(actions()).toEqual([]);
    expect(await storedSettings(group)).toEqual({ gif: false });
});

test("!toggle works only in groups", async () => {
    const group = await createGroup({ owner: createUser(), settings: { gif: false } });
    await sendMessage({
        chat: privateChat(botOwner),
        from: botOwner,
        text: `!toggle ${group.id} gif`,
    });
    expect(await storedSettings(group)).toEqual({ gif: false });
});
