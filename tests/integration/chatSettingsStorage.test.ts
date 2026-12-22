import { expect, test } from "bun:test";
import { bot, createGroup, createUser, storedSettings } from "../support/bot";
import { describeIntegration, eventually } from "../support/integration";
import * as dbGroup from "../../src/modules/chats/chats.repository";
import {
    getChatSettings,
    toggleSetting,
    updateChatSettingsParam,
} from "../../src/modules/chat-settings/chat-settings.service";
import { forgetChat } from "../../src/modules/chats/cache";

describeIntegration("chat settings in Postgres", () => {
    test("changed settings are read back after the bot forgets everything it had in memory", async () => {
        const group = await createGroup({ owner: createUser(), settings: { gif: false } });
        const id = BigInt(group.id);
        const replies = ["Перша відповідь", 'Друга, з "лапками" та 🇺🇦'];

        await updateChatSettingsParam(bot.api, id, { reply_msg: replies, ru_threshold: 7 });
        await eventually(async () =>
            expect(await storedSettings(group)).toMatchObject({ ru_threshold: 7 }),
        );
        forgetChat(id);

        expect(await getChatSettings(bot.api, id)).toMatchObject({
            gif: false,
            reply_msg: replies,
            ru_threshold: 7,
            ru_remove: true,
        });
    });

    test("saving settings also refreshes the title, username and member count of the group", async () => {
        const group = await createGroup({
            title: "New title",
            username: "new_name",
            settings: { gif: false },
        });
        const id = BigInt(group.id);
        const old = (await dbGroup.get(id))!;
        await dbGroup.update({ ...old, name: "Old title", username: "old_name", member_count: 1 });

        await toggleSetting(bot.api, id, "stickers");

        await eventually(async () => {
            expect(await dbGroup.get(id)).toMatchObject({
                name: "New title",
                username: "new_name",
                member_count: 10,
            });
        });
    });
});
