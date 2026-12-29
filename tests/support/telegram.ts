import type { Chat, ChatAdministratorRights, ChatMember, Message, User } from "@grammyjs/types";
import { fault } from "./faults";
import { parseFormatted } from "./formatting";
import { services } from "./mode";
import { serveTelegram } from "./network";
import { richHtmlProblem } from "./richHtml";

/**
 * A small fake Telegram server. It answers the HTTP requests grammY makes, so everything above the wire
 * (plugins, API transformers, auto-retry, error classes) is the real code.
 *
 * Formatted and over-long texts are refused as Telegram would refuse them.
 * A rich message keeps its HTML in `rich_html`, which Telegram does not have: `buttons` and `shown` read it.
 *
 * It is not a full simulation: banning or restricting a user is recorded as a call but does not change
 * the member list, and message text is kept as sent, with its Markdown or HTML markup.
 */

// The payload of any Bot API method. Tests read its fields without narrowing them by the method.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type IPayload = Record<string, any>;

export interface IApiCall {
    method: string;
    payload: IPayload;
}

export interface IApiError {
    code: number;
    description: string;
    retryAfter?: number;
}

export interface ITestChat {
    info: Chat & { linked_chat_id?: number };
    members: Map<number, ChatMember>;
}

export const BOT_USER = {
    id: 100_000_001,
    is_bot: true,
    first_name: "Test Bot",
    username: "test_cleaner_bot",
} as const;

/** A message of the fake server. A hidden (ephemeral) one has the id 0 and an id of its own. */
export type IStoredMessage = Message & { rich_html?: string };

const chats = new Map<number, ITestChat>();
const messages = new Map<string, IStoredMessage>();
const hiddenKey = (chatId: unknown, userId: unknown, id: unknown) =>
    `${chatId}:${userId}:hidden:${id}`;
const calls: IApiCall[] = [];
const failures = new Map<
    string,
    { error: IApiError | "network"; times: number; chatId?: number }
>();
let inFlight = 0;
const answeredQueries = new Set<string>();

/**
 * Ids never repeat within a file, because the source caches settings and admins by chat id.
 * Integration files start from a random id, because they share one Redis and may run in parallel.
 */
let lastId = services ? crypto.getRandomValues(new Uint32Array(1))[0] >>> 4 : 0;
export const nextId = (): number => ++lastId;

export const telegram = {
    /** Everything the bot sent during the current test, oldest first, optionally for one method only. */
    calls: (method?: string): IApiCall[] =>
        calls.filter((call) => !method || call.method === method),
    /** Payloads of one method, the shortest way to assert on what the bot sent. */
    payloads: (method: string): IPayload[] => telegram.calls(method).map((call) => call.payload),
    /** Forgets recorded calls, e.g. those made while a test was being set up. */
    clearCalls: (): void => void calls.splice(0),
    /**
     * Makes the next `times` calls of a method fail, with an API error or with no connection at all.
     * With `chatId`, only calls for that chat fail: useful when the bot also reports to its owner.
     */
    fail(method: string, error: IApiError | "network", times = 1, chatId?: number): void {
        failures.set(method, { error, times, chatId });
    },
    /** The current state of a message, after all edits. Undefined when it was deleted. */
    message: (chatId: number, messageId: number): IStoredMessage | undefined =>
        messages.get(`${chatId}:${messageId}`),
    /** `message`, for a hidden message too. */
    current: (message: Message): IStoredMessage | undefined =>
        "ephemeral_message_id" in message
            ? messages.get(
                  hiddenKey(
                      message.chat.id,
                      message.receiver_user?.id,
                      message.ephemeral_message_id,
                  ),
              )
            : telegram.message(message.chat.id, message.message_id),
    /** The last message in the chat that only this user sees. */
    lastHiddenMessage: (chatId: number, userId: number): IStoredMessage | undefined =>
        [...messages.values()].findLast(
            (m) => m.chat.id === chatId && "receiver_user" in m && m.receiver_user?.id === userId,
        ),
    lastBotMessage(chatId: number): IStoredMessage {
        const found = [...messages.values()].findLast(
            (m) => m.chat.id === chatId && m.from?.id === BOT_USER.id && !("receiver_user" in m),
        );
        if (!found) throw new Error(`The bot has no message in chat ${chatId}`);
        return found;
    },
    addChat: (chat: ITestChat): void => void chats.set(chat.info.id, chat),
    /** Changes the role or rights of a user, as Telegram sees it. */
    setMember: (chatId: number, member: ChatMember): void =>
        void chats.get(chatId)?.members.set(member.user.id, member),
    /** The user leaves the chat or loses the admin role, as Telegram sees it. */
    removeMember: (chatId: number, userId: number): void =>
        void chats.get(chatId)?.members.delete(userId),
    storeMessage: (message: Message): void =>
        void messages.set(`${message.chat.id}:${message.message_id}`, message),
    isIdle: (): boolean => inFlight === 0,
    reset(): void {
        calls.length = 0;
        failures.clear();
        answeredQueries.clear();
    },
};

class ApiFailure extends Error {
    constructor(readonly error: IApiError) {
        super(error.description);
    }
}

function chatById(id: unknown): ITestChat {
    const chat = chats.get(Number(id));
    if (!chat) throw new ApiFailure({ code: 400, description: "Bad Request: chat not found" });
    return chat;
}

/** Refuses what Telegram would refuse: broken markup, and texts over the limit once parsed. */
function checkText({ text, caption, parse_mode }: IPayload) {
    for (const [source, limit] of [
        [text, 4096],
        [caption, 1024],
    ]) {
        if (source === undefined) continue;
        let parsed;
        try {
            parsed = parseFormatted(String(source), parse_mode);
        } catch (error) {
            throw new ApiFailure({ code: 400, description: (error as Error).message });
        }
        if (parsed.text.length > limit)
            throw new ApiFailure({ code: 400, description: "Bad Request: message is too long" });
    }
}

/** A broken screen is a bug of the bot, never something a test wants: hence a fault and not only a refusal. */
function checkRich({ rich_message }: IPayload) {
    if (!rich_message) return;
    const problem = richHtmlProblem(rich_message.html);
    if (!problem) return;
    fault(`A broken rich message: ${problem}`);
    throw new ApiFailure({ code: 400, description: `Bad Request: ${problem}` });
}

function sendRichMessage(payload: IPayload): Message {
    checkRich(payload);
    const { rich_message, ephemeral_message_parameters: hidden, ...rest } = payload;
    if (!hidden) {
        const message = { ...sendMessage(rest), rich_html: rich_message.html } as IStoredMessage;
        telegram.storeMessage(message);
        return message;
    }
    const chat = chatById(payload.chat_id);
    if (chat.members.get(BOT_USER.id)?.status !== "administrator")
        throw new ApiFailure({ code: 400, description: "Bad Request: not enough rights" });
    const receiver = chat.members.get(hidden.receiver_user_id);
    if (!receiver) throw new ApiFailure({ code: 400, description: "Bad Request: user not found" });
    const message = {
        message_id: 0,
        ephemeral_message_id: nextId(),
        receiver_user: receiver.user,
        date: Math.floor(Date.now() / 1000),
        chat: chat.info,
        from: BOT_USER,
        rich_html: rich_message.html,
    } as unknown as IStoredMessage & { ephemeral_message_id: number };
    messages.set(hiddenKey(chat.info.id, receiver.user.id, message.ephemeral_message_id), message);
    return message;
}

function hiddenMessage({ chat_id, receiver_user_id, ephemeral_message_id }: IPayload) {
    const key = hiddenKey(chat_id, receiver_user_id, ephemeral_message_id);
    const message = messages.get(key);
    if (!message)
        throw new ApiFailure({ code: 400, description: "Bad Request: message not found" });
    return { key, message };
}

function sendMessage(payload: IPayload): Message {
    const chat = chatById(payload.chat_id);
    const { text, caption, reply_markup } = payload;
    checkText(payload);
    const message = {
        message_id: nextId(),
        date: Math.floor(Date.now() / 1000),
        chat: chat.info,
        from: BOT_USER,
        ...(text !== undefined && { text }),
        ...(caption !== undefined && { caption }),
        ...(reply_markup?.inline_keyboard && { reply_markup }),
    } as Message;
    telegram.storeMessage(message);
    return message;
}

function editMessage(payload: IPayload): Message {
    const message = telegram.message(Number(payload.chat_id), payload.message_id);
    if (!message)
        throw new ApiFailure({ code: 400, description: "Bad Request: message to edit not found" });
    const { text, caption, reply_markup } = payload;
    checkText(payload);
    checkRich(payload);
    const rich_html = payload.rich_message?.html;
    if (rich_html !== undefined && rich_html === message.rich_html)
        throw new ApiFailure({
            code: 400,
            description: "Bad Request: message is not modified",
        });
    // Like Telegram, an edit without reply_markup removes the keyboard.
    const edited = {
        ...message,
        ...(text !== undefined && { text }),
        ...(caption !== undefined && { caption }),
        ...(rich_html !== undefined && { rich_html, text: undefined }),
        reply_markup,
    };
    telegram.storeMessage(edited as Message);
    return edited as Message;
}

const succeed = () => true;

const methods: Record<string, (payload: IPayload) => unknown> = {
    getMe: () => ({
        ...BOT_USER,
        can_join_groups: true,
        can_read_all_group_messages: true,
        supports_inline_queries: false,
    }),
    getChat: ({ chat_id }) => chatById(chat_id).info,
    getChatAdministrators: ({ chat_id }) =>
        [...chatById(chat_id).members.values()].filter(
            (m) => m.status === "creator" || m.status === "administrator",
        ),
    getChatMember: ({ chat_id, user_id }) =>
        chatById(chat_id).members.get(Number(user_id)) ?? {
            status: "left",
            user: { id: Number(user_id), is_bot: false, first_name: "Stranger" },
        },
    sendMessage,
    sendRichMessage,
    editEphemeralMessageText: (payload) => {
        checkRich(payload);
        const { key, message } = hiddenMessage(payload);
        if (message.rich_html === payload.rich_message.html)
            throw new ApiFailure({
                code: 400,
                description: "Bad Request: message is not modified",
            });
        messages.set(key, { ...message, rich_html: payload.rich_message.html });
        return true;
    },
    deleteEphemeralMessage: (payload) => messages.delete(hiddenMessage(payload).key),
    sendPhoto: sendMessage,
    sendMediaGroup: (payload) =>
        payload.media.map((item: object) => sendMessage({ chat_id: payload.chat_id, ...item })),
    forwardMessage: ({ chat_id, from_chat_id, message_id }) => {
        const original = telegram.message(Number(from_chat_id), message_id);
        return sendMessage({ chat_id, text: original?.text, caption: original?.caption });
    },
    editMessageText: editMessage,
    editMessageReplyMarkup: editMessage,
    deleteMessage: ({ chat_id, message_id }) => {
        messages.delete(`${chat_id}:${message_id}`);
        return true;
    },
    // Telegram shows the first answer to a button press only. A later one is refused, and left out of the
    // calls, so that no test takes an alert nobody saw for a shown one.
    answerCallbackQuery: (payload) => {
        if (answeredQueries.has(payload.callback_query_id)) {
            fault(`A second answer to one button press: ${JSON.stringify(payload)}`);
            calls.splice(
                calls.findIndex((call) => call.payload === payload),
                1,
            );
            throw new ApiFailure({
                code: 400,
                description: "Bad Request: query is already answered",
            });
        }
        answeredQueries.add(payload.callback_query_id);
        return true;
    },
    approveChatJoinRequest: succeed,
    banChatMember: succeed,
    banChatSenderChat: succeed,
    declineChatJoinRequest: succeed,
    restrictChatMember: succeed,
    setMessageReaction: succeed,
    unbanChatMember: succeed,
    unbanChatSenderChat: succeed,
};

async function readPayload(init?: RequestInit): Promise<IPayload> {
    const type = new Headers(init?.headers).get("content-type") ?? "";
    // grammY switches to a multipart stream when a call uploads a file.
    if (type.startsWith("multipart/"))
        return {
            multipart: await new Response(init!.body, { headers: { "content-type": type } }).text(),
        };
    return init?.body ? JSON.parse(String(init.body)) : {};
}

function takeFailure(method: string, payload: IPayload): IApiError | "network" | undefined {
    const failure = failures.get(method);
    if (!failure || (failure.chatId !== undefined && failure.chatId !== Number(payload.chat_id)))
        return undefined;
    if (--failure.times <= 0) failures.delete(method);
    return failure.error;
}

function answer(method: string, payload: IPayload): Response {
    try {
        const failure = takeFailure(method, payload);
        if (failure === "network") throw new Error("Test network failure");
        if (failure) throw new ApiFailure(failure);
        const respond = methods[method];
        if (!respond)
            throw fault(
                `Fake Telegram does not implement "${method}". Add it to tests/support/telegram.ts.`,
            );
        return Response.json({ ok: true, result: respond(payload) });
    } catch (error) {
        if (!(error instanceof ApiFailure)) throw error;
        const { code, description, retryAfter } = error.error;
        return Response.json({
            ok: false,
            error_code: code,
            description,
            ...(retryAfter !== undefined && { parameters: { retry_after: retryAfter } }),
        });
    }
}

serveTelegram(async (url, init) => {
    inFlight++;
    try {
        const method = url.slice(url.lastIndexOf("/") + 1);
        const payload = await readPayload(init);
        calls.push({ method, payload });
        return answer(method, payload);
    } finally {
        inFlight--;
    }
});

/** Rights of a moderator: what the bot needs, and what it requires from an admin. */
export const MODERATOR_RIGHTS: ChatAdministratorRights = {
    is_anonymous: false,
    can_manage_chat: true,
    can_send_welcome_messages: false,
    can_delete_messages: true,
    can_manage_video_chats: false,
    can_restrict_members: true,
    can_promote_members: false,
    can_change_info: false,
    can_invite_users: true,
    can_post_stories: false,
    can_edit_stories: false,
    can_delete_stories: false,
};

export const creator = (user: User): ChatMember => ({
    status: "creator",
    user,
    is_anonymous: false,
});
export const member = (user: User): ChatMember => ({ status: "member", user });
export const administrator = (
    user: User,
    rights: Partial<ChatAdministratorRights> = {},
): ChatMember => ({
    status: "administrator",
    user,
    can_be_edited: false,
    ...MODERATOR_RIGHTS,
    ...rights,
});
