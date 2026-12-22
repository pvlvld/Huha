import { expect, test } from "bun:test";
import { botOwner, createUser, sendMessage, telegram } from "../../support/bot";
import { existingMessage, privileged } from "./helpers";

test.each(["!ban", "!unban 12345", "!mute 12345"])(
    "ignore_roles does not let an admin without the rights use %s",
    async (command) => {
        const { group, limitedAdmin } = privileged;
        await sendMessage({
            chat: group,
            from: botOwner,
            text: `!toggle ${group.id} ignore_roles`,
        });
        // Each run switches the setting over, so make sure it is on.
        if (telegram.payloads("sendMessage").at(-1)!.text.endsWith("false")) {
            await sendMessage({
                chat: group,
                from: botOwner,
                text: `!toggle ${group.id} ignore_roles`,
            });
        }
        telegram.clearCalls();

        const spam = existingMessage({ chat: group, from: createUser(), text: "spam" });
        await sendMessage({
            chat: group,
            from: limitedAdmin,
            text: command,
            reply_to_message: spam,
        });

        expect(telegram.calls("banChatMember")).toEqual([]);
        expect(telegram.calls("unbanChatMember")).toEqual([]);
        expect(telegram.calls("restrictChatMember")).toEqual([]);
        expect(telegram.calls("deleteMessage")).toEqual([]);
    },
);
