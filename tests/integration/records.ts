import { nextId } from "../support/telegram";
import type { AdminInputWithPerm, GroupInput } from "../../src/modules/chats/db.types";

/** Rows in the shape src/db expects, with ids that no other test uses. */
export function newGroup(overrides: Partial<GroupInput> = {}): GroupInput {
    const id = BigInt(-1_001_000_000_000 - nextId());
    return {
        id,
        name: "Book club",
        username: null,
        settings: "{}",
        member_count: 10,
        ...overrides,
    };
}

export function newAdmin(overrides: Partial<AdminInputWithPerm> = {}): AdminInputWithPerm {
    // Larger than 32 bits, like the ids of recent Telegram accounts.
    const id = BigInt(7_000_000_000 + nextId());
    return {
        id,
        name: "Olena",
        username: null,
        status: "administrator",
        has_moder_perm: true,
        ...overrides,
    };
}
