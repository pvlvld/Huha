import { type Admin, type Group, type Stats } from "@prisma/client";

export type GroupInput = Group;

export type GroupInputWithoutSettings = Omit<Group, "settings">;

export type AdminInput = Admin;

export type AdminInputWithPerm = Omit<Admin, "status"> & {
    status: "creator" | "administrator";
    has_moder_perm: boolean;
};

export type StatsInput = Stats;
/** The human admins of a chat by user id. */
export type IChatAdmins = ReadonlyMap<number, Readonly<AdminInputWithPerm>>;
