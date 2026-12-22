import { nextId } from "../support/telegram";
import type { IAdminRecord, IGroupInput } from "../../src/modules/chats/chats.types";

/** Rows in the shape src/db expects, with ids that no other test uses. */
export function newGroup(overrides: Partial<IGroupInput> = {}): IGroupInput {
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

export function newAdmin(overrides: Partial<IAdminRecord> = {}): IAdminRecord {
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
