import type { ChatMemberAdministrator, ChatMemberOwner } from "@grammyjs/types";

export type ChatAdmin = ChatMemberOwner | ChatMemberAdministrator;

export type GroupAdministratorPermissions = Omit<
    ChatMemberAdministrator,
    "status" | "user" | "custom_title"
>;
