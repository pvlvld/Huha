import type { Message, User } from "@grammyjs/types";
import {
    administrator,
    buttons,
    clickButton,
    createGroup,
    createUser,
    type IGroup,
    privateChat,
    sendMessage,
    sendUpdate,
    telegram,
} from "../../support/bot";
import { nextId } from "../../support/telegram";

export const NOT_ADMIN_ANYMORE = "Схоже, що ти вже не адмін в цій групі :(";
export const BACK = "🔙 Назад";

/** Sends /settings in the private chat and returns the menu message. */
export async function openSettings(admin: User): Promise<Message> {
    await sendMessage({ chat: privateChat(admin), from: admin, text: "/settings" });
    return telegram.lastBotMessage(admin.id);
}

/** Opens /settings, presses the given buttons one after another and forgets the API calls made on the way. */
export async function openMenu(admin: User, ...path: string[]): Promise<Message> {
    const menu = await openSettings(admin);
    for (const label of path) await clickButton(menu, label, admin);
    telegram.clearCalls();
    return menu;
}

type IGroupOptions = NonNullable<Parameters<typeof createGroup>[0]>;

interface IOpenedMenu {
    owner: User;
    group: IGroup;
    menu: Message;
}

/** A chat with these settings, and its owner standing in the submenu reached through `path`. */
export async function ownerInMenu(
    path: readonly string[],
    settings: NonNullable<IGroupOptions["settings"]>,
    options: Omit<IGroupOptions, "settings" | "title" | "owner"> = {},
): Promise<IOpenedMenu> {
    const owner = createUser();
    const group = await createGroup({ ...options, title: "Book club", owner, settings });
    return { owner, group, menu: await openMenu(owner, "Book club", ...path) };
}

/** Presses the "?" button in the row of the button that starts with `label`. */
export async function clickHelp(menu: Message, label: string, from: User): Promise<void> {
    const current = telegram.message(menu.chat.id, menu.message_id)!;
    const row = current.reply_markup!.inline_keyboard.find((r) => r[0].text.startsWith(label));
    const help = row?.find((button) => button.text === "?");
    if (!help || !("callback_data" in help)) throw new Error(`No "?" button next to "${label}"`);
    await pressRaw(current, help.callback_data, from);
}

/** Delivers a button press with an explicit message and data, for messages that are not in their latest state. */
export async function pressRaw(message: Message, data: string, from: User): Promise<void> {
    await sendUpdate({
        callback_query: {
            id: String(nextId()),
            from: { ...from },
            chat_instance: "test",
            message: structuredClone(message),
            data,
        },
    } as Parameters<typeof sendUpdate>[0]);
}

/** Texts of the pop-up windows shown to the user, in order. */
export const alerts = (): string[] =>
    telegram
        .payloads("answerCallbackQuery")
        .filter((answer) => answer.show_alert)
        .map((answer) => answer.text);

/** The label of the first button that starts with `text`, or undefined. */
export const label = (menu: Message, text: string): string | undefined =>
    buttons(menu)
        .flat()
        .find((button) => button.startsWith(text));

/** An admin loses the role, and Telegram tells the bot about it. */
export async function demote(group: IGroup, user: User): Promise<void> {
    telegram.removeMember(group.id, user.id);
    await sendUpdate({
        chat_member: {
            chat: { ...group },
            from: { ...user },
            date: Math.floor(Date.now() / 1000),
            old_chat_member: administrator(user),
            new_chat_member: { status: "member", user },
        },
    } as Parameters<typeof sendUpdate>[0]);
}
