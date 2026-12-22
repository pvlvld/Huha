import { beforeEach, expect, test } from "bun:test";
import { describeIntegration } from "../support/integration";
import prisma from "../../src/infra/prisma";
import * as dbStats from "../../src/modules/stats/stats.repository";

const NUMBERS = { total_messages: 100, deleted_messages: 5, groups: 2, users: 50 };

describeIntegration("daily statistics in Postgres", () => {
    beforeEach(async () => void (await prisma.stats.deleteMany()));

    test("a day is found by any moment of the same UTC day", async () => {
        await dbStats.create({ day: new Date("2030-01-31T10:15:00Z"), ...NUMBERS });

        const row = { day: new Date("2030-01-31T00:00:00Z"), ...NUMBERS };
        expect(await dbStats.get(new Date("2030-01-31T00:00:00Z"))).toEqual(row);
        expect(await dbStats.get(new Date("2030-01-31T23:59:59Z"))).toEqual(row);
        expect(await dbStats.get(new Date("2030-02-01T00:00:00Z"))).toBeNull();
    });

    test("creating a day twice keeps the first numbers", async () => {
        await dbStats.create({ day: new Date("2030-01-31T10:00:00Z"), ...NUMBERS });

        const second = await dbStats.create({
            day: new Date("2030-01-31T11:00:00Z"),
            ...NUMBERS,
            total_messages: 1,
        });

        expect(second).toBeNull();
        expect(await dbStats.get(new Date("2030-01-31"))).toMatchObject(NUMBERS);
    });

    test("updating a day changes that day only, and an unknown day is not created", async () => {
        await dbStats.create({ day: new Date("2030-01-30"), ...NUMBERS });
        await dbStats.create({ day: new Date("2030-01-31"), ...NUMBERS });

        await dbStats.update({
            day: new Date("2030-01-31T18:00:00Z"),
            ...NUMBERS,
            total_messages: 300,
        });
        expect(await dbStats.update({ day: new Date("2030-02-01"), ...NUMBERS })).toBeNull();

        const rows = await prisma.stats.findMany({ orderBy: { day: "asc" } });
        expect(rows.map((row) => row.total_messages)).toEqual([100, 300]);
    });

    test("an upsert creates the day first and updates it later", async () => {
        await dbStats.upsert({ day: new Date("2030-01-31T10:00:00Z"), ...NUMBERS });
        await dbStats.upsert({ day: new Date("2030-01-31T11:00:00Z"), ...NUMBERS, users: 60 });

        expect(await prisma.stats.findMany()).toEqual([
            { day: new Date("2030-01-31"), ...NUMBERS, users: 60 },
        ]);
    });
});
