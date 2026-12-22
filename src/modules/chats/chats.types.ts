import type { Admin, Group } from "@prisma/client";
import type { ChatMemberAdministrator, ChatMemberOwner } from "grammy/types";

export type GroupInput = Group;

export type GroupInputWithoutSettings = Omit<Group, "settings">;

export type ChatAdmin = ChatMemberOwner | ChatMemberAdministrator;

export type GroupAdministratorPermissions = Omit<
    ChatMemberAdministrator,
    "status" | "user" | "custom_title"
>;

/** An admin of one chat: the person and their role there. */
export type IAdminRecord = Omit<Admin, "status"> & {
    status: ChatAdmin["status"];
    has_moder_perm: boolean;
};

/** The human admins of a chat by user id. */
export type IChatAdmins = ReadonlyMap<number, Readonly<IAdminRecord>>;
