import { describe, expect, setSystemTime, test } from "bun:test";
import type { User } from "@grammyjs/types";
import { createUser, editMessage, sendMessage, telegram, type IGroup } from "../../support/bot";
import { BANNED_STICKER, createChat, RUSSIAN_TEXT, sentTo, writeRussian } from "../fixtures";

const NOW = new Date("2030-05-01T12:00:00Z");
const nowSeconds = NOW.getTime() / 1000;
const channel = { id: -1_003_000_000_010, type: "channel", title: "Some channel" } as const;

const sendSticker = (chat: IGroup, from: User) =>
    sendMessage({ chat, from, sticker: BANNED_STICKER });

function restrictions() {
    return telegram
        .calls()
        .filter(({ method }) =>
            ["restrictChatMember", "banChatMember", "banChatSenderChat"].includes(method),
        );
}

describe("punishment for Russian text", () => {
    test("nobody is punished by default", async () => {
        await writeRussian(await createChat());

        expect(restrictions()).toEqual([]);
        expect(telegram.calls("deleteMessage")).toHaveLength(1);
    });

    test("mute takes away every right for ru_restrict_time seconds", async () => {
        setSystemTime(NOW);
        const author = createUser();
        const chat = await createChat({
            settings: { ru_restrict_type: "mute", ru_restrict_time: 600 },
        });
        await writeRussian(chat, author);

        const [{ method, payload }] = restrictions();
        expect(method).toBe("restrictChatMember");
        expect(payload).toMatchObject({
            chat_id: chat.id,
            user_id: author.id,
            until_date: nowSeconds + 600,
        });
        expect(payload.permissions).toMatchObject({
            can_send_messages: false,
            can_send_photos: false,
        });
        expect(Object.values(payload.permissions)).not.toContain(true);
    });

    test("ban removes the author for ru_restrict_time seconds", async () => {
        setSystemTime(NOW);
        const author = createUser();
        const chat = await createChat({
            settings: { ru_restrict_type: "ban", ru_restrict_time: 3600 },
        });
        await writeRussian(chat, author);

        expect(restrictions()).toEqual([
            {
                method: "banChatMember",
                payload: { chat_id: chat.id, user_id: author.id, until_date: nowSeconds + 3600 },
            },
        ]);
    });

    test("ban blocks the channel when the message was sent on its behalf", async () => {
        const chat = await createChat({ settings: { ru_restrict_type: "ban" } });
        await writeRussian(chat, createUser(), { sender_chat: channel });

        expect(restrictions()).toEqual([
            {
                method: "banChatSenderChat",
                payload: { chat_id: chat.id, sender_chat_id: channel.id },
            },
        ]);
    });

    test("mute only removes a channel's message: Telegram cannot mute channels", async () => {
        const chat = await createChat({
            settings: { ru_restrict_type: "mute", media_restrict_type: "mute" },
        });
        await writeRussian(chat, createUser(), { sender_chat: channel });
        await sendMessage({
            chat,
            from: createUser(),
            sender_chat: channel,
            sticker: BANNED_STICKER,
        });

        expect(restrictions()).toEqual([]);
        expect(telegram.calls("deleteMessage")).toHaveLength(2);
    });

    test("the end of the punishment is not rounded to seconds", async () => {
        setSystemTime(new Date(NOW.getTime() + 250));
        const chat = await createChat({
            settings: { ru_restrict_type: "mute", ru_restrict_time: 600 },
        });
        await writeRussian(chat);

        expect(restrictions()[0].payload.until_date).toBe(nowSeconds + 600.25);
    });

    for (const field of ["text", "caption"] as const) {
        test(`an edited ${field} is punished by the text rule, not the media rule`, async () => {
            setSystemTime(NOW);
            const author = createUser();
            const chat = await createChat({
                settings: { ru_restrict_type: "ban", ru_restrict_time: 600 },
            });
            const message = await sendMessage({ chat, from: author, [field]: "Добрий вечір" });

            await editMessage(message, { [field]: RUSSIAN_TEXT });

            expect(restrictions()).toEqual([
                {
                    method: "banChatMember",
                    payload: { chat_id: chat.id, user_id: author.id, until_date: nowSeconds + 600 },
                },
            ]);
        });

        test(`an edited ${field} punishes nobody by default`, async () => {
            const chat = await createChat();
            const message = await sendMessage({
                chat,
                from: createUser(),
                [field]: "Добрий вечір",
            });

            await editMessage(message, { [field]: RUSSIAN_TEXT });

            expect(restrictions()).toEqual([]);
            expect(telegram.calls("deleteMessage")).toHaveLength(1);
        });
    }

    test("media settings do not apply to text", async () => {
        const chat = await createChat({
            settings: { media_restrict_type: "ban", media_restrict_time: 60 },
        });
        await writeRussian(chat);

        expect(restrictions()).toEqual([]);
    });
});

describe("punishment for banned media", () => {
    test("a banned sticker mutes for a minute by default", async () => {
        setSystemTime(NOW);
        const author = createUser();
        await sendSticker(await createChat(), author);

        expect(restrictions()).toMatchObject([
            {
                method: "restrictChatMember",
                payload: { user_id: author.id, until_date: nowSeconds + 60 },
            },
        ]);
    });

    test("uses its own type and time, not those for text", async () => {
        setSystemTime(NOW);
        const author = createUser();
        const chat = await createChat({
            settings: {
                media_restrict_type: "ban",
                media_restrict_time: 120,
                ru_restrict_type: "mute",
                ru_restrict_time: 999,
            },
        });
        await sendSticker(chat, author);

        expect(restrictions()).toEqual([
            {
                method: "banChatMember",
                payload: { chat_id: chat.id, user_id: author.id, until_date: nowSeconds + 120 },
            },
        ]);
    });

    test("off only deletes the sticker", async () => {
        const chat = await createChat({
            settings: { media_restrict_type: "off", ru_restrict_type: "ban" },
        });
        await sendSticker(chat, createUser());

        expect(restrictions()).toEqual([]);
        expect(telegram.calls("deleteMessage")).toHaveLength(1);
    });
});

describe("limits of the punishment", () => {
    for (const type of ["mute", "ban"] as const) {
        test(`${type} never touches admins, even in chats that moderate their messages`, async () => {
            const admin = createUser();
            const chat = await createChat({
                admins: [admin],
                settings: {
                    ignore_admins: false,
                    ru_restrict_type: type,
                    media_restrict_type: type,
                },
            });
            await writeRussian(chat, admin);
            await sendSticker(chat, admin);

            expect(telegram.calls("deleteMessage")).toHaveLength(2);
            expect(restrictions()).toEqual([]);
        });
    }

    for (const [type, method, extra] of [
        ["mute", "restrictChatMember", {}],
        ["ban", "banChatMember", {}],
        ["ban", "banChatSenderChat", { sender_chat: channel }],
    ] as const) {
        test(`the message is still removed and answered when ${method} is refused`, async () => {
            const chat = await createChat({ settings: { ru_restrict_type: type } });
            telegram.fail(method, { code: 400, description: "Bad Request: not enough rights" });

            await writeRussian(chat, createUser(), extra);

            expect(restrictions()).toHaveLength(1);
            expect(telegram.calls("deleteMessage")).toHaveLength(1);
            expect(sentTo(chat)).toHaveLength(1);
        });
    }
});

test("banned packs match in any letter case", async () => {
    const chat = await createChat();
    const isRemoved = async (set_name: string) => {
        telegram.clearCalls();
        await sendMessage({ chat, from: createUser(), sticker: { ...BANNED_STICKER, set_name } });
        return telegram.calls("deleteMessage").length === 1;
    };

    expect(await isRemoved("wagnergroup")).toBe(true);
    expect(await isRemoved("WagnerGroup")).toBe(true);
    expect(await isRemoved("UkrainianPigs")).toBe(true);
    expect(await isRemoved("svO793")).toBe(true);
    expect(await isRemoved("spv_b3a0862f862818dca8599a6b132e89ec_by_stckrRobot")).toBe(true);
});
