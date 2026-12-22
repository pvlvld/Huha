import { Prisma } from "@prisma/client";
import type { Admin, AdminToGroup, Group, Stats } from "@prisma/client";
import { fault } from "./faults";

/**
 * In-memory stand-in for PrismaClient. It knows only the query shapes the bot uses and fails the test
 * on anything else, instead of silently returning a wrong result. Extend it when a new shape appears.
 */
export const db = {
    groups: new Map<bigint, Group>(),
    admins: new Map<bigint, Admin>(),
    /** Keyed by `${adminId}:${groupId}`. */
    links: new Map<string, AdminToGroup>(),
    /** Keyed by ISO date, e.g. "2030-01-31". */
    stats: new Map<string, Stats>(),
};

let databaseError: Error | undefined;
let failuresLeft = 0;

/** Makes every query fail until the end of the current test, or only the next `times` queries. */
export function breakDatabase(error = new Error("Test database is down"), times = Infinity): void {
    databaseError = error;
    failuresLeft = times;
}

export function resetFakeDb(): void {
    databaseError = undefined;
    for (const table of Object.values(db)) table.clear();
}

// The arguments of any Prisma query: the fake reads whichever keys the query has.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type IArgs = Record<string, any>;

const linkKey = (adminId: bigint | number, groupId: bigint | number) => `${adminId}:${groupId}`;
const dayKey = (day: Date) => day.toISOString().slice(0, 10);

function prismaError(code: string, message: string): Error {
    return new Prisma.PrismaClientKnownRequestError(message, { code, clientVersion: "fake" });
}

function pick(value: IArgs, allowed: string[], where: string): IArgs {
    const unknown = Object.keys(value).filter(
        (key) => value[key] !== undefined && !allowed.includes(key),
    );
    if (unknown.length)
        throw fault(`fakePrisma: ${where} does not support "${unknown.join(", ")}"`);
    return value;
}

/** Prisma leaves a column alone when its new value is undefined. */
function defined<T extends object>(data: T): T {
    return Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)) as T;
}

function insert<K, V>(table: Map<K, V>, key: K, row: V): V {
    if (table.has(key)) throw prismaError("P2002", `Unique constraint failed: ${String(key)}`);
    table.set(key, row);
    return { ...row };
}

function existing<K, V>(table: Map<K, V>, key: K): V {
    const row = table.get(key);
    if (!row) throw prismaError("P2025", `Record not found: ${String(key)}`);
    return row;
}

function copy<V extends object>(row: V | undefined): V | null {
    return row ? { ...row } : null;
}

function insertGroup(data: IArgs): Group {
    const {
        id,
        name,
        username = null,
        settings,
        member_count = 0,
    } = pick(data, ["id", "name", "username", "settings", "member_count"], "group.create");
    if (typeof settings !== "string") throw new Error("Argument `settings` is missing.");
    return insert(db.groups, BigInt(id), {
        id: BigInt(id),
        name,
        username,
        settings,
        member_count,
    });
}

function insertAdmin(data: IArgs): Admin {
    const { id, name, username = null } = pick(data, ["id", "name", "username"], "admin.create");
    return insert(db.admins, BigInt(id), { id: BigInt(id), name, username });
}

/** Resolves a nested `{ connect } | { create } | { connectOrCreate }` relation to the related id. */
function relate(
    relation: IArgs,
    table: Map<bigint, unknown>,
    create: (data: IArgs) => { id: bigint },
): bigint {
    pick(relation, ["connect", "create", "connectOrCreate"], "relation");
    if (relation.connect) return existing(table, relation.connect.id) && relation.connect.id;
    if (relation.create) return create(relation.create).id;
    const { where, create: data } = relation.connectOrCreate;
    return table.has(where.id) ? where.id : create(data).id;
}

function insertLink(data: IArgs): AdminToGroup {
    const {
        admin,
        group,
        status = null,
        has_moder_perm,
    } = pick(data, ["admin", "group", "status", "has_moder_perm"], "adminToGroup.create");
    if (typeof has_moder_perm !== "boolean")
        throw new Error("Argument `has_moder_perm` is missing.");
    const groupId = relate(group, db.groups, insertGroup);
    const adminId = relate(admin, db.admins, insertAdmin);
    return insert(db.links, linkKey(adminId, groupId), {
        adminId,
        groupId,
        status,
        has_moder_perm,
    });
}

function deleteLinks(match: (link: AdminToGroup) => boolean): void {
    for (const [key, link] of db.links) if (match(link)) db.links.delete(key);
}

const models: Record<string, Record<string, (args: IArgs) => unknown>> = {
    group: {
        findUnique: ({ where }) => copy(db.groups.get(where.id)),
        findMany: (args) => {
            pick(args, ["select"], "group.findMany");
            return [...db.groups.values()].map((group) =>
                args.select ? project(group, args.select) : { ...group },
            );
        },
        count: () => db.groups.size,
        update: ({ where, data }) => {
            pick(data, ["id", "name", "username", "settings", "member_count"], "group.update");
            return { ...Object.assign(existing(db.groups, where.id), defined(data)) };
        },
        upsert: ({ where, create, update }) => {
            if (db.groups.has(where.id)) return models.group.update({ where, data: update });
            const { admins, ...group } = create;
            const links: IArgs[] = admins
                ? pick(admins, ["connectOrCreate"], "group.upsert admins").connectOrCreate
                : [];
            // The real query is one transaction: check for conflicts before the first write.
            for (const link of links) {
                const id = link.create.admin.create?.id;
                if (db.admins.has(id))
                    throw prismaError("P2002", `Unique constraint failed: ${id}`);
            }
            const created = insertGroup(group);
            for (const link of links)
                insertLink({ ...link.create, group: { connect: { id: created.id } } });
            return created;
        },
        delete: ({ where }) => {
            const group = existing(db.groups, where.id);
            db.groups.delete(where.id);
            deleteLinks((link) => link.groupId === where.id);
            return group;
        },
    },
    admin: {
        findUnique: ({ where }) => copy(db.admins.get(where.id)),
        findMany: (args) => {
            pick(args, ["select", "where"], "admin.findMany");
            let admins = [...db.admins.values()];
            if (args.where) {
                if (JSON.stringify(args.where) !== '{"groups":{"none":{}}}')
                    throw fault("fakePrisma: unknown admin.findMany filter");
                const linked = new Set([...db.links.values()].map((link) => link.adminId));
                admins = admins.filter((admin) => !linked.has(admin.id));
            }
            return admins.map((admin) =>
                args.select ? project(admin, args.select) : { ...admin },
            );
        },
        updateMany: ({ where, data }) => {
            pick(data, ["name", "username"], "admin.updateMany");
            const admin = db.admins.get(BigInt(where.id));
            if (admin) Object.assign(admin, defined(data));
            return { count: admin ? 1 : 0 };
        },
        deleteMany: (args) => {
            const idle = models.admin.findMany(args) as Admin[];
            for (const admin of idle) db.admins.delete(admin.id);
            return { count: idle.length };
        },
        delete: ({ where }) => {
            const admin = existing(db.admins, where.id);
            db.admins.delete(where.id);
            deleteLinks((link) => link.adminId === where.id);
            return admin;
        },
    },
    adminToGroup: {
        create: ({ data }) => insertLink(data),
        findFirst: ({ where }) => {
            pick(where, ["adminId", "groupId"], "adminToGroup.findFirst");
            return copy(db.links.get(linkKey(where.adminId, where.groupId)));
        },
        findMany: ({ where, include }) => {
            pick(where, ["groupId"], "adminToGroup.findMany");
            return [...db.links.values()]
                .filter((link) => link.groupId === where.groupId)
                .map((link) => ({
                    ...link,
                    ...(include?.admin && { admin: copy(db.admins.get(link.adminId)) }),
                }));
        },
        update: ({ where, data }) => {
            const link = existing(
                db.links,
                linkKey(where.adminId_groupId.adminId, where.adminId_groupId.groupId),
            );
            const { admin, group, ...columns } = pick(
                data,
                ["admin", "group", "status", "has_moder_perm"],
                "adminToGroup.update",
            );
            if (group) relate(group, db.groups, insertGroup);
            if (admin) relate(admin, db.admins, insertAdmin);
            return { ...Object.assign(link, defined(columns)) };
        },
        updateMany: ({ where, data }) => {
            const { has_moder_perm } = pick(data, ["has_moder_perm"], "adminToGroup.updateMany");
            const link = db.links.get(linkKey(where.adminId, where.groupId));
            if (link) link.has_moder_perm = has_moder_perm as boolean;
            return { count: link ? 1 : 0 };
        },
        delete: ({ where }) => {
            const key = linkKey(where.adminId_groupId.adminId, where.adminId_groupId.groupId);
            const link = existing(db.links, key);
            db.links.delete(key);
            return link;
        },
    },
    stats: {
        findFirst: ({ where }) => copy(db.stats.get(dayKey(where.day))),
        create: ({ data }) => insert(db.stats, dayKey(data.day), { ...(data as Stats) }),
        update: ({ where, data }) => ({
            ...Object.assign(existing(db.stats, dayKey(where.day)), defined(data)),
        }),
    },
};

function project(row: object, select: IArgs): object {
    return Object.fromEntries(Object.entries(row).filter(([key]) => select[key]));
}

function queryRaw(sql: string, values: unknown[]): unknown {
    if (/SELECT SUM\("member_count"\) FROM "Group"/.test(sql)) {
        const counts = [...db.groups.values()].map((group) => group.member_count);
        // SUM over zero rows is NULL in SQL.
        return [{ sum: counts.length ? BigInt(counts.reduce((a, b) => a + b, 0)) : null }];
    }
    if (/FROM "Group" JOIN "AdminToGroup" .* WHERE "AdminToGroup"."adminId" = \?$/.test(sql)) {
        return [...db.links.values()]
            .filter((link) => link.adminId === values[0])
            .map((link) =>
                Object.assign(
                    project(db.groups.get(link.groupId)!, {
                        id: true,
                        name: true,
                        username: true,
                        settings: true,
                    }),
                    { status: link.status, has_moder_perm: link.has_moder_perm },
                ),
            );
    }
    throw fault(`fakePrisma: unknown raw query: ${sql}`);
}

async function run<T>(query: () => T): Promise<T> {
    if (databaseError && failuresLeft-- > 0) throw databaseError;
    return query();
}

/** Turns access to anything the fake lacks into a test failure with a clear message. */
function strict<T extends object>(target: T, name: string): T {
    return new Proxy(target, {
        get(object, key) {
            // `then` is probed by `await`, symbols by the console and the test runner.
            if (key in object || typeof key === "symbol" || key === "then")
                return Reflect.get(object, key);
            throw fault(`fakePrisma: ${name}.${key} is not implemented`);
        },
    });
}

export function createFakePrisma(): object {
    const client: Record<string, unknown> = {
        $disconnect: async () => {},
        $queryRaw: (sql: TemplateStringsArray, ...values: unknown[]) =>
            run(() => queryRaw(sql.join("?").replace(/\s+/g, " ").trim(), values)),
    };
    for (const [model, operations] of Object.entries(models)) {
        const wrapped = Object.entries(operations).map(([name, operation]) => [
            name,
            (args: IArgs = {}) => run(() => operation(args)),
        ]);
        client[model] = strict(Object.fromEntries(wrapped), model);
    }
    return strict(client, "prisma");
}
