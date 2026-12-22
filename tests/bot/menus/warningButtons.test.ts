import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import type { Message, User } from "@grammyjs/types";
import {
    administrator,
    BOT_USER,
    botOwner,
    buttons,
    clickButton,
    createGroup,
    createUser,
    creator,
    type IGroup,
    sendMessage,
    telegram,
} from "../../support/bot";
import { db } from "../../support/fakePrisma";
import { alerts, pressRaw } from "./menuHelpers";

type IGroupOptions = NonNullable<Parameters<typeof createGroup>[0]>;

// The source prints every warning and every unexpected error.
const silenced = [spyOn(console, "log"), spyOn(console, "error")];
beforeEach(() => silenced.forEach((spy) => spy.mockImplementation(() => {})));
afterEach(() => silenced.forEach((spy) => spy.mockReset()));

interface IWarning {
    group: IGroup;
    offender: User;
    offense: Message;
    warning: Message;
}

/** Someone writes in Russian, and the bot answers with a warning that has the moderation buttons. */
async function warned(
    options: IGroupOptions = {},
    offense: Partial<Message> = {},
): Promise<IWarning> {
    const offender = createUser({ first_name: "Offender" });
    const group = await createGroup({
        title: "Book club",
        ...options,
        settings: { ru_remove: false, reply_remove: false, cas_check: false, ...options.settings },
    });
    const sent = await sendMessage({
        chat: group,
        from: offender,
        text: "это сообщение",
        ...offense,
    });
    const warning = withLinkEntity(telegram.lastBotMessage(group.id));
    telegram.clearCalls();
    return { group, offender, offense: sent, warning };
}

/** Telegram turns links in HTML into entities. The buttons find the offender in the last one. */
function withLinkEntity(message: Message): Message {
    const url = [...message.text!.matchAll(/href="([^"]+)"/g)].at(-1)![1];
    const parsed = {
        ...message,
        entities: [{ type: "text_link", offset: 0, length: 1, url }],
    } as Message;
    telegram.storeMessage(parsed);
    return parsed;
}

const answers = () => telegram.payloads("answerCallbackQuery").map((answer) => answer.text);

describe("buttons under a warning", () => {
    test.each([
        { settings: { ru_remove: false }, expected: ["Видалити", "Бан"] },
        { settings: { ru_remove: true }, expected: ["Бан"] },
        { settings: { ru_remove: false, ru_restrict_type: "ban" }, expected: ["Видалити"] },
    ])(
        "with $settings only what the bot has not done itself is offered",
        async ({ settings, expected }) => {
            const { warning } = await warned({ settings: settings as IGroupOptions["settings"] });

            expect(buttons(warning).flat()).toEqual([...expected]);
        },
    );
});

describe("under a warning about a message without text or caption", () => {
    const russian = "это сообщение";

    test.each<[string, Partial<Message>]>([
        [
            "poll",
            {
                poll: {
                    id: "1",
                    question: russian,
                    options: [],
                    total_voter_count: 0,
                    is_closed: false,
                    is_anonymous: true,
                    type: "regular",
                    allows_multiple_answers: false,
                    allows_revoting: false,
                    members_only: false,
                },
            } as Partial<Message>,
        ],
        ["checklist", { checklist: { title: russian, tasks: [] } }],
        [
            "rich message",
            {
                rich_message: { blocks: [{ type: "paragraph", text: russian }] },
            } as Partial<Message>,
        ],
    ])("about a %s they are the usual ones", async (_, content) => {
        const { warning } = await warned({}, { text: undefined, ...content });

        expect(buttons(warning).flat()).toEqual(["Видалити", "Бан"]);
    });
});

describe("who may press them", () => {
    const REFUSAL = "Лише для адміністраторів з правом видалення повідомлень та бану.";
    const weakRights = { can_restrict_members: false };

    test.each(["Видалити", "Бан"])("%s is refused for an ordinary member", async (button) => {
        const { offender, warning } = await warned();

        await clickButton(warning, button, offender);

        expect(alerts()).toEqual([REFUSAL]);
        expect(telegram.calls("deleteMessage")).toEqual([]);
        expect(telegram.calls("banChatMember")).toEqual([]);
        expect(buttons(warning).flat()).toEqual(["Видалити", "Бан"]);
    });

    test("an admin without the right to restrict members is refused", async () => {
        const weak = createUser();
        const { warning } = await warned({
            owner: createUser(),
            admins: [administrator(weak, weakRights)],
        });

        await clickButton(warning, "Бан", weak);

        expect(alerts()).toEqual([REFUSAL]);
        expect(telegram.calls("banChatMember")).toEqual([]);
    });

    test.each(["Видалити", "Бан"])(
        "%s stays refused when moderation ignores all admins",
        async (button) => {
            const weak = createUser();
            const { warning } = await warned({
                owner: createUser(),
                admins: [administrator(weak, weakRights)],
                settings: { ignore_roles: true },
            });

            await clickButton(warning, button, weak);

            expect(alerts()).toEqual([REFUSAL]);
            expect(telegram.calls("deleteMessage")).toEqual([]);
            expect(telegram.calls("banChatMember")).toEqual([]);
        },
    );

    test("the person who runs the bot is accepted in every chat", async () => {
        const { group, offense, warning } = await warned();

        await clickButton(warning, "Видалити", botOwner);

        expect(telegram.payloads("deleteMessage")).toEqual([
            { chat_id: group.id, message_id: offense.message_id },
        ]);
    });

    test("the look at the current admins also updates the stored ones", async () => {
        const [owner, formerAdmin, newAdmin] = [createUser(), createUser(), createUser()];
        const { group, warning } = await warned({ owner, admins: [formerAdmin] });
        const members = [creator(owner), administrator(newAdmin), administrator(BOT_USER)];
        telegram.addChat({
            info: group,
            members: new Map(members.map((m) => [m.user.id, m])),
            memberCount: 10,
        });

        await clickButton(warning, "Видалити", newAdmin);

        const stored = [...db.links.values()]
            .filter((link) => link.groupId === BigInt(group.id))
            .map((link) => Number(link.adminId));
        expect(stored.sort()).toEqual([owner.id, newAdmin.id].sort());
    });

    test("an admin the bot does not know yet is accepted after one look at the current admins", async () => {
        const newAdmin = createUser();
        const owner = createUser();
        const { group, warning } = await warned({ owner });
        const members = [creator(owner), administrator(newAdmin), administrator(BOT_USER)];
        telegram.addChat({
            info: group,
            members: new Map(members.map((m) => [m.user.id, m])),
            memberCount: 10,
        });

        await clickButton(warning, "Видалити", newAdmin);

        expect(telegram.calls("getChatAdministrators")).toHaveLength(1);
        expect(answers()).toEqual(["Повідомлення видалено."]);
    });

    test("strangers cannot make the bot ask Telegram for admins more than once a minute", async () => {
        const { offender, warning } = await warned({ owner: createUser() });

        await clickButton(warning, "Бан", offender);
        await clickButton(warning, "Бан", offender);
        expect(telegram.calls("getChatAdministrators")).toHaveLength(1);
        expect(alerts()).toEqual([REFUSAL, REFUSAL]);
    });
});

describe("the delete button", () => {
    test("deletes the offending message and removes the buttons", async () => {
        const owner = createUser();
        const { group, offense, warning } = await warned({ owner });

        await clickButton(warning, "Видалити", owner);

        expect(telegram.payloads("deleteMessage")).toEqual([
            { chat_id: group.id, message_id: offense.message_id },
        ]);
        expect(buttons(warning)).toEqual([]);
        expect(answers()).toEqual(["Повідомлення видалено."]);
        expect(telegram.calls("banChatMember")).toEqual([]);
    });

    test("treats a message that is already gone as deleted", async () => {
        const owner = createUser();
        const { warning } = await warned({ owner });
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message to delete not found",
        });

        await clickButton(warning, "Видалити", owner);

        expect(answers()).toEqual(["Повідомлення видалено."]);
        expect(buttons(warning)).toEqual([]);
    });

    test.each([
        ["Bad Request: not enough rights", "У бота немає прав на видалення."],
        ["Bad Request: message can't be deleted", "У бота немає прав на видалення."],
        ["Bad Request: something new", "Щось пішло не так. Не вдалось видалити."],
    ])("explains the error %p and keeps the buttons", async (description, explanation) => {
        const owner = createUser();
        const { warning } = await warned({ owner });
        telegram.fail("deleteMessage", { code: 400, description });

        await clickButton(warning, "Видалити", owner);

        expect(alerts()).toEqual([explanation]);
        expect(buttons(warning).flat()).toEqual(["Видалити", "Бан"]);
    });
});

describe("the ban button", () => {
    test("bans the offender, deletes the message and removes the buttons", async () => {
        const owner = createUser();
        const { group, offender, offense, warning } = await warned({ owner });

        await clickButton(warning, "Бан", owner);

        expect(telegram.payloads("banChatMember")).toEqual([
            { chat_id: group.id, user_id: offender.id },
        ]);
        expect(telegram.payloads("deleteMessage")).toEqual([
            { chat_id: group.id, message_id: offense.message_id },
        ]);
        expect(buttons(warning)).toEqual([]);
        expect(answers()).toEqual(["Користувача забанено."]);
        expect(telegram.payloads("sendMessage")).toEqual([]);
    });

    test("does not delete the message again when the bot has already done it", async () => {
        const owner = createUser();
        const { warning } = await warned({ owner, settings: { ru_remove: true } });

        await clickButton(warning, "Бан", owner);

        expect(telegram.calls("banChatMember")).toHaveLength(1);
        expect(telegram.calls("deleteMessage")).toEqual([]);
    });

    test("bans a channel when the message was written on its behalf", async () => {
        const owner = createUser();
        const channel = { id: -1_003_000_000_001, type: "channel", title: "Some channel" } as const;
        const { group, warning } = await warned({ owner }, { sender_chat: channel });

        await clickButton(warning, "Бан", owner);

        expect(telegram.payloads("banChatSenderChat")).toEqual([
            { chat_id: group.id, sender_chat_id: channel.id },
        ]);
        expect(telegram.calls("banChatMember")).toEqual([]);
        expect(answers()).toEqual(["Канал забанено."]);
    });

    test("by an admin is reported to the owner, with names escaped", async () => {
        const owner = createUser();
        const admin = createUser({ first_name: "<Taras>" });
        const { offender, warning } = await warned({
            title: "Books & tea",
            owner,
            admins: [admin],
        });

        await clickButton(warning, "Бан", admin);

        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({
                chat_id: owner.id,
                text: `Чат: "Books &amp; tea"\nАдміністратор &lt;Taras&gt; видав бан за російську <a href="tg://user?id=${offender.id}">користувачу</a>.`,
                parse_mode: "HTML",
                disable_notification: true,
            }),
        ]);
    });

    test("a banned channel is reported without a link, and the bot's owner without a name", async () => {
        const owner = createUser();
        const channel = { id: -1_003_000_000_002, type: "channel", title: "Some channel" } as const;
        const { warning } = await warned({ owner }, { sender_chat: channel });

        await clickButton(warning, "Бан", botOwner);

        expect(telegram.payloads("sendMessage").map((sent) => sent.text)).toEqual([
            'Чат: "Book club"\nАдміністратор Адмін видав бан за російську анонімному каналу.',
        ]);
    });

    test("in a chat without a known owner is not reported", async () => {
        const admin = createUser();
        const { warning } = await warned({ admins: [admin] });

        await clickButton(warning, "Бан", admin);

        expect(answers()).toEqual(["Користувача забанено."]);
        expect(telegram.payloads("sendMessage")).toEqual([]);
    });

    test.each([
        [
            "Bad Request: user is an administrator of the chat",
            "Не можна забанити адміністратора чату.",
        ],
        ["Bad Request: can't remove chat owner", "Не можна забанити власника чату."],
        [
            "Bad Request: not enough rights to restrict/unrestrict chat member",
            "У бота немає прав на бан.",
        ],
        ["Bad Request: something new", "Щось пішло не так. Не вдалось забанити."],
    ])("explains the error %p and touches nothing else", async (description, explanation) => {
        const owner = createUser();
        const { warning } = await warned({ owner, admins: [createUser()] });
        telegram.fail("banChatMember", { code: 400, description });

        await clickButton(warning, "Бан", owner);

        expect(alerts()).toEqual([explanation]);
        expect(telegram.calls("deleteMessage")).toEqual([]);
        expect(buttons(warning).flat()).toEqual(["Видалити", "Бан"]);
    });
});

test("a warning without the hidden link to the offender cannot be acted on", async () => {
    const owner = createUser();
    const { warning } = await warned({ owner });
    telegram.storeMessage({
        ...warning,
        entities: [
            { type: "text_link", offset: 0, length: 1, url: "https://example.com/some/page" },
        ],
    } as Message);

    await clickButton(warning, "Бан", owner);

    expect(alerts()).toEqual(["Не вдалось знайти дані повідомлення."]);
    expect(telegram.calls("banChatMember")).toEqual([]);
});

test("a warning too old for Telegram to include its text cannot be acted on", async () => {
    const owner = createUser();
    const { group, warning } = await warned({ owner });
    const ban = warning.reply_markup!.inline_keyboard[0][1] as { callback_data: string };

    await pressRaw(
        { message_id: warning.message_id, chat: { ...group }, date: 0 } as Message,
        ban.callback_data,
        owner,
    );

    expect(telegram.calls("banChatMember")).toEqual([]);
    expect(buttons(warning).flat()).toEqual(["Щось пішло не так"]);
});
