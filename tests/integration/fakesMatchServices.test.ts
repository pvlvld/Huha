import { afterEach, beforeEach, expect, test } from "bun:test";
import type { PrismaClient } from "@prisma/client";
import "../support/bot"; // first, see "Import order" in tests/README.md
import prisma from "../../src/infra/prisma";
import { createFakePrisma, resetFakeDb } from "../support/fakePrisma";
import { FakeRedis, redisStore } from "../support/fakeRedis";
import { describeIntegration } from "../support/integration";
import { nextId } from "../support/telegram";
import redis from "../../src/infra/redis";

/**
 * Unit and bot tests trust the in-memory fakes. Here the query shapes used in src run against a fake and the real
 * service, and both must give the same answer.
 *
 * Known differences, not covered below:
 * - The fake returns `Stats.day` with the time it was given. Postgres cuts it to the date.
 * - A failed nested create in the fake can leave the group behind. In Postgres it is one transaction.
 * - The fake returns rows in insertion order. Postgres promises no order, so rows are sorted here.
 */
const real = prisma;
const fake = createFakePrisma() as PrismaClient;

type IQuery = (client: PrismaClient) => Promise<unknown>;

/** Runs the steps one by one and collects their results, with errors reduced to the Prisma code. */
async function outcomes(client: PrismaClient, steps: IQuery[]): Promise<unknown[]> {
    const results: unknown[] = [];
    for (const step of steps) {
        try {
            const result = await step(client);
            results.push(
                Array.isArray(result)
                    ? result.map((row) => Bun.inspect(row, { sorted: true })).sort()
                    : result,
            );
        } catch (error) {
            results.push({ failedWith: (error as { code?: string }).code });
        }
    }
    return results;
}

async function expectSameOutcomes(...steps: IQuery[]): Promise<unknown[]> {
    const expected = await outcomes(real, steps);
    expect(await outcomes(fake, steps)).toEqual(expected);
    return expected;
}

const GROUP = { id: -1001n, name: "Book club", username: null, settings: "{}", member_count: 10 };
const OTHER_GROUP = { ...GROUP, id: -1002n, name: "Film club", member_count: 5 };
const ADMIN = { id: 7_000_000_001n, name: "Olena", username: "olena_test" };

const addAdmin =
    (admin: typeof ADMIN, group: typeof GROUP): IQuery =>
    (client) =>
        client.adminToGroup.create({
            data: {
                has_moder_perm: true,
                status: "administrator",
                group: { connectOrCreate: { where: { id: group.id }, create: group } },
                admin: { create: admin },
            },
        });
const connectAdmin =
    (id: bigint, group: typeof GROUP): IQuery =>
    (client) =>
        client.adminToGroup.create({
            data: {
                has_moder_perm: false,
                status: "creator",
                group: { connectOrCreate: { where: { id: group.id }, create: group } },
                admin: { connect: { id } },
            },
        });
const upsertGroup =
    (group: typeof GROUP, admins: (typeof ADMIN)[]): IQuery =>
    (client) =>
        client.group.upsert({
            where: { id: group.id },
            update: group,
            create: {
                ...group,
                admins: {
                    connectOrCreate: admins.map((admin) => ({
                        where: { adminId_groupId: { adminId: admin.id, groupId: group.id } },
                        create: {
                            status: "administrator",
                            has_moder_perm: true,
                            admin: { create: admin },
                        },
                    })),
                },
            },
        });
const adminsOf =
    (groupId: bigint): IQuery =>
    (client) =>
        client.adminToGroup.findMany({ where: { groupId }, include: { admin: true } });
const allGroups: IQuery = (client) => client.group.findMany({ select: { id: true } });
const allAdmins: IQuery = (client) => client.admin.findMany({ select: { id: true } });
const idleAdmins: IQuery = (client) => client.admin.findMany({ where: { groups: { none: {} } } });

describeIntegration("the fakes answer like the real services", () => {
    beforeEach(async () => {
        await real.group.deleteMany();
        await real.admin.deleteMany();
        await real.stats.deleteMany();
    });
    afterEach(() => {
        resetFakeDb();
        redisStore.clear();
    });

    test("storing groups with admins, including conflicts", async () => {
        const [, , conflict] = await expectSameOutcomes(
            upsertGroup(GROUP, [ADMIN]),
            adminsOf(GROUP.id),
            upsertGroup(OTHER_GROUP, [ADMIN]),
            allGroups,
            upsertGroup({ ...GROUP, name: "Renamed" }, []),
            (client) => client.group.findUnique({ where: { id: GROUP.id } }),
            adminsOf(GROUP.id),
        );
        expect(conflict).toEqual({ failedWith: "P2002" });
    });

    test("adding an admin to groups, twice to the same one", async () => {
        const [, , duplicate, unknownAdmin] = await expectSameOutcomes(
            addAdmin(ADMIN, GROUP),
            connectAdmin(ADMIN.id, OTHER_GROUP),
            connectAdmin(ADMIN.id, OTHER_GROUP),
            connectAdmin(404n, GROUP),
            (client) =>
                client.adminToGroup.findFirst({
                    where: { adminId: ADMIN.id, groupId: OTHER_GROUP.id },
                }),
            (client) =>
                client.adminToGroup.findFirst({ where: { adminId: ADMIN.id, groupId: 404n } }),
            adminsOf(GROUP.id),
            adminsOf(OTHER_GROUP.id),
        );
        expect(duplicate).toEqual({ failedWith: "P2002" });
        expect(unknownAdmin).toEqual({ failedWith: "P2025" });
    });

    test("updating rights and groups, and skipping undefined columns", async () => {
        const setRights =
            (adminId: bigint): IQuery =>
            (client) =>
                client.adminToGroup.update({
                    where: { adminId_groupId: { adminId, groupId: GROUP.id } },
                    data: {
                        status: "creator",
                        has_moder_perm: false,
                        admin: {
                            connectOrCreate: {
                                where: { id: ADMIN.id },
                                create: { ...ADMIN, name: "Olha" },
                            },
                        },
                        group: { connectOrCreate: { where: { id: GROUP.id }, create: GROUP } },
                    },
                });
        const rename =
            (id: bigint): IQuery =>
            (client) =>
                client.group.update({
                    where: { id },
                    data: { name: "Renamed", username: undefined, settings: undefined },
                });

        await expectSameOutcomes(
            addAdmin(ADMIN, { ...GROUP, settings: '{"gif":false}' }),
            setRights(ADMIN.id),
            setRights(404n),
            adminsOf(GROUP.id),
            rename(GROUP.id),
            rename(404n),
            (client) => client.group.findUnique({ where: { id: GROUP.id } }),
            (client) => client.admin.findUnique({ where: { id: ADMIN.id } }),
            (client) => client.admin.findUnique({ where: { id: 404n } }),
        );
    });

    test("deleting groups, admins and links, with their cascades", async () => {
        const second = { ...ADMIN, id: 7_000_000_002n };
        const unlink: IQuery = (client) =>
            // src passes plain numbers here, unlike everywhere else.
            client.adminToGroup.delete({
                where: {
                    adminId_groupId: {
                        adminId: Number(second.id),
                        groupId: Number(OTHER_GROUP.id),
                    },
                },
            });
        await expectSameOutcomes(
            addAdmin(ADMIN, GROUP),
            addAdmin(second, OTHER_GROUP),
            idleAdmins,
            (client) => client.group.delete({ where: { id: GROUP.id } }),
            (client) => client.group.delete({ where: { id: GROUP.id } }),
            adminsOf(GROUP.id),
            idleAdmins,
            (client) => client.admin.delete({ where: { id: ADMIN.id } }),
            (client) => client.admin.delete({ where: { id: ADMIN.id } }),
            unlink,
            unlink,
            connectAdmin(second.id, OTHER_GROUP),
            (client) => client.admin.delete({ where: { id: second.id } }),
            adminsOf(OTHER_GROUP.id),
            allAdmins,
            allGroups,
        );
    });

    test("counts and raw queries, also on empty tables", async () => {
        const total: IQuery = (client) => client.$queryRaw`SELECT SUM("member_count") FROM "Group"`;
        // The same text as in src/modules/chats/admins.repository.ts.
        const groupsOf: IQuery = (client) => client.$queryRaw`
    SELECT
      "Group".id,
      "Group".name,
      "Group".username,
      "Group".settings,
      "AdminToGroup".status,
      "AdminToGroup".has_moder_perm
    FROM
      "Group"
    JOIN
      "AdminToGroup" ON "Group".id = "AdminToGroup"."groupId"
    WHERE
      "AdminToGroup"."adminId" = ${ADMIN.id}
  `;
        const count: IQuery = (client) => client.group.count();
        await expectSameOutcomes(
            total,
            count,
            groupsOf,
            addAdmin(ADMIN, GROUP),
            connectAdmin(ADMIN.id, OTHER_GROUP),
            total,
            count,
            groupsOf,
        );
    });

    test("daily statistics", async () => {
        const row = { total_messages: 1, deleted_messages: 2, groups: 3, users: 4 };
        const at = (time: string) => new Date(`2030-01-31T${time}Z`);
        // Without the day, see the known differences above.
        const numbers = (stats: object | null) => stats && { ...stats, day: undefined };
        await expectSameOutcomes(
            async (client) =>
                numbers(await client.stats.create({ data: { day: at("10:00:00"), ...row } })),
            (client) => client.stats.create({ data: { day: at("11:00:00"), ...row } }),
            async (client) =>
                numbers(await client.stats.findFirst({ where: { day: at("23:59:59") } })),
            (client) => client.stats.findFirst({ where: { day: new Date("2030-02-01") } }),
            async (client) =>
                numbers(
                    await client.stats.update({
                        where: { day: at("12:00:00") },
                        data: { ...row, users: 9 },
                    }),
                ),
            (client) => client.stats.update({ where: { day: new Date("2030-02-01") }, data: row }),
        );
    });

    test("Redis commands", async () => {
        const prefix = `chat:-${nextId()}:user_slow_mode:`;
        const run = async (
            client: Pick<FakeRedis, "get" | "set" | "ttl" | "unlink" | "pipeline" | "scanStream">,
        ) => {
            const results: unknown[] = [];
            const attempt = async (command: () => Promise<unknown>) =>
                results.push(await command().catch((error: Error) => `failed: ${error.message}`));

            await attempt(() => client.set(`${prefix}1`, "1", "EX", 60));
            await attempt(() => client.set(`${prefix}2`, "2"));
            await attempt(() => client.set(`${prefix}3`, "3", "EX", 0));
            await attempt(() => client.set(`${prefix}3`, "3", "EX", -60));
            for (const user of [1, 2, 3]) {
                await attempt(() => client.ttl(prefix + user));
                await attempt(() => client.get(prefix + user));
            }
            const found: string[] = [];
            for await (const keys of client.scanStream({ match: `${prefix}*`, count: 100 }))
                found.push(...keys);
            results.push(found.sort());
            await attempt(() => client.pipeline().unlink(`${prefix}1`).unlink(`${prefix}3`).exec());
            await attempt(() => client.unlink(`${prefix}1`, `${prefix}2`));
            return results;
        };

        const expected = await run(redis as never);
        expect(await run(new FakeRedis())).toEqual(expected);
    });
});
