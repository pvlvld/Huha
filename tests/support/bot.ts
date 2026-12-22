import { afterEach } from "bun:test";
import type {
    CallbackQuery,
    Chat,
    ChatAdministratorRights,
    InlineKeyboardButton,
    Message,
    MessageEntity,
    Update,
    User,
} from "@grammyjs/types";
import { createApp } from "../../src/app";
import prisma from "../../src/infra/prisma";
import type { ChatSettings } from "../../src/modules/chat-settings/chat-settings.types";
import { OWNER_ID, TEST_ENV } from "./env";
import { administrator, BOT_USER, creator, member, nextId, telegram } from "./telegram";

export const bot = createApp({ token: TEST_ENV.BOT_TOKEN });
export { telegram };
export { administrator, BOT_USER, creator, member } from "./telegram";

export type IGroup = Chat.SupergroupChat;

await bot.init();
telegram.reset();

afterEach(async () => {
    await settle();
    telegram.reset();
});

export function createUser(overrides: Partial<User> = {}): User {
    const user: User = {
        id: 200_000_000 + nextId(),
        is_bot: false,
        first_name: "Olena",
        ...overrides,
    };
    telegram.addChat({ info: privateChat(user), members: new Map(), memberCount: 2 });
    return user;
}

/** The person who runs the bot (`DADDY`): may use owner-only commands and receives service messages. */
export const botOwner = createUser({ id: OWNER_ID, first_name: "Bot Owner" });

export function privateChat(user: User): Chat.PrivateChat {
    return { id: user.id, type: "private", first_name: user.first_name, username: user.username };
}

interface IGroupOptions {
    title?: string;
    username?: string;
    owner?: User;
    /** Admins with moderator rights. For other rights put `administrator(user, rights)` into `admins`. */
    admins?: (User | ReturnType<typeof administrator>)[];
    /** Ordinary members. Only needed when the source looks the user up. */
    members?: User[];
    /** Rights the bot has in the chat, or `false` when it is not an admin. */
    botRights?: Partial<ChatAdministratorRights> | false;
    memberCount?: number;
    /** Every group has a linked channel by default. Pass `null` for a group without one. */
    linkedChannelId?: number | null;
    /**
     * Non-default settings. When given, the group and its admins are already in the database, as for a chat
     * the bot has worked in before. Without it, the bot has never seen the chat.
     */
    settings?: Partial<ChatSettings>;
}

export async function createGroup(options: IGroupOptions = {}): Promise<IGroup> {
    const {
        title = "Test group",
        username,
        owner,
        admins = [],
        members = [],
        botRights = {},
        memberCount = 10,
    } = options;
    const linkedChannelId =
        options.linkedChannelId === undefined
            ? -1_002_000_000_000 - nextId()
            : options.linkedChannelId;
    // The source tells supergroups by the "-100" prefix of the id.
    const group = {
        id: -1_001_000_000_000 - nextId(),
        type: "supergroup",
        title,
        ...(username && { username }),
    } as IGroup;
    const all = [
        ...(owner ? [creator(owner)] : []),
        ...admins.map((admin) => ("status" in admin ? admin : administrator(admin))),
        ...members.map(member),
        botRights ? administrator(BOT_USER, botRights) : member(BOT_USER),
    ];
    telegram.addChat({
        info: { ...group, ...(linkedChannelId && { linked_chat_id: linkedChannelId }) },
        members: new Map(all.map((chatMember) => [chatMember.user.id, chatMember])),
        memberCount,
    });

    if (options.settings) {
        await prisma.group.upsert({
            where: { id: BigInt(group.id) },
            update: {},
            create: {
                id: BigInt(group.id),
                name: title,
                username,
                settings: JSON.stringify(options.settings),
                member_count: memberCount,
            },
        });
        for (const admin of all) {
            if (admin.user.is_bot || admin.status === "member") continue;
            const { id, first_name: name, username } = admin.user;
            const isKnown = await prisma.admin.findUnique({ where: { id: BigInt(id) } });
            await prisma.adminToGroup.create({
                data: {
                    status: admin.status,
                    has_moder_perm:
                        admin.status === "creator" ||
                        (admin.status === "administrator" &&
                            admin.can_delete_messages &&
                            admin.can_restrict_members),
                    group: { connect: { id: BigInt(group.id) } },
                    admin: isKnown
                        ? { connect: { id: BigInt(id) } }
                        : { create: { id: BigInt(id), name, username } },
                },
            });
        }
    }
    return group;
}

/** Settings of a chat as stored in the database, without defaults. Undefined when the chat is not stored. */
export async function storedSettings(chat: {
    id: number;
}): Promise<Partial<ChatSettings> | undefined> {
    const row = await prisma.group.findUnique({ where: { id: BigInt(chat.id) } });
    return row ? JSON.parse(row.settings) : undefined;
}

export type IMessageInput = {
    chat: Chat;
    from: User;
    text?: string;
    entities?: MessageEntity[];
} & Partial<Omit<Message, "chat" | "from">>;

export function createMessage(input: IMessageInput): Message {
    const command = /^\/\w+(@\w+)?/.exec(input.text ?? "");
    return {
        message_id: nextId(),
        date: Math.floor(Date.now() / 1000),
        // Telegram marks commands with an entity, and bot.command() relies on it.
        ...(command && {
            entities: [{ type: "bot_command", offset: 0, length: command[0].length }],
        }),
        ...input,
        // The bot adds fields to ctx.chat, so every update needs its own copy, as in production.
        chat: { ...input.chat },
        from: { ...input.from },
    } as Message;
}

/** Delivers a raw update and waits until the bot stops sending requests. Rejects if a handler throws. */
export async function sendUpdate(update: Omit<Update, "update_id">): Promise<void> {
    try {
        await bot.handleUpdate({ update_id: nextId(), ...update } as Update);
    } finally {
        await settle();
    }
}

/** Delivers a new message: text by default, or any other content through `Message` fields. */
export async function sendMessage(input: IMessageInput): Promise<Message> {
    const message = createMessage(input);
    telegram.storeMessage(message);
    await sendUpdate({ message: structuredClone(message) } as Partial<Update>);
    return message;
}

export async function editMessage(message: Message, changes: Partial<Message>): Promise<void> {
    const edited = { ...message, ...changes, edit_date: Math.floor(Date.now() / 1000) } as Message;
    telegram.storeMessage(edited);
    await sendUpdate({ edited_message: structuredClone(edited) } as Partial<Update>);
}

/** Labels of a message's inline keyboard, row by row, after all edits. */
export function buttons(message: Message): string[][] {
    return keyboard(message).map((row) => row.map((button) => button.text));
}

function keyboard(message: Message): InlineKeyboardButton[][] {
    return (
        telegram.message(message.chat.id, message.message_id)?.reply_markup?.inline_keyboard ?? []
    );
}

/** Presses the button whose label is or starts with `label`, on the current state of the message. */
export async function clickButton(message: Message, label: string, from: User): Promise<void> {
    const all = keyboard(message).flat();
    const button = all.find((b) => b.text === label) ?? all.find((b) => b.text.startsWith(label));
    if (!button || !("callback_data" in button)) {
        throw new Error(
            `No clickable button "${label}". Buttons: ${all.map((b) => b.text).join(" | ")}`,
        );
    }
    const current = structuredClone(telegram.message(message.chat.id, message.message_id)!);
    await sendUpdate({
        callback_query: {
            id: String(nextId()),
            from: { ...from },
            chat_instance: "test",
            message: current,
            data: button.callback_data,
        } as CallbackQuery,
    });
}

// Captured before a test can install fake timers.
const realSetImmediate = setImmediate;

/**
 * Waits for work the handlers started without awaiting it. "Idle" means no Telegram request for several
 * event loop turns, which is enough for the in-memory fakes. It does not wait for timers, and with the real
 * database use `eventually` instead.
 */
export async function settle(): Promise<void> {
    for (let quietTurns = 0, seen = telegram.calls().length; quietTurns < 10; quietTurns++) {
        await new Promise<void>((resolve) => realSetImmediate(resolve));
        const now = telegram.calls().length;
        if (now !== seen || !telegram.isIdle()) {
            seen = now;
            quietTurns = 0;
        }
    }
}
