import prisma from "./prisma";
import type * as DB from "../types/db";
import { stringify } from "../utils/stringify";

const DEBUG = process.env.DEBUG;

export const create = async (stats: DB.StatsInput) => {
    if (DEBUG) {
        console.log(`stats.create ${stringify(stats)}`);
    }

    try {
        return await prisma.stats.create({ data: stats });
    } catch (error) {
        console.log(error);
        return null;
    }
};

export const update = async (stats: DB.StatsInput) => {
    if (DEBUG) {
        console.log(`stats.update ${stringify(stats)}`);
    }

    try {
        return await prisma.stats.update({
            where: { day: stats.day },
            data: stats,
        });
    } catch (error) {
        console.error(error);
        return null;
    }
};

export const get = async (date: Date) => {
    if (DEBUG) {
        console.log(`stats.get ${stringify(date)}`);
    }

    try {
        return await prisma.stats.findFirst({
            where: { day: date },
        });
    } catch (error) {
        console.error(error);
        return null;
    }
};

export const upsert = async (stats: DB.StatsInput) => {
    if (DEBUG) {
        console.log(`stats.upsert ${stringify(stats)}`);
    }

    try {
        const isAlreadyExist = !!(await prisma.stats.findFirst({
            where: { day: stats.day },
            select: { day: true },
        }));

        switch (isAlreadyExist) {
            case true:
                console.log("Status date exist. Update.");
                return await update(stats);

            case false:
                console.log("Status date not exist. Create.");
                return await create(stats);
        }
    } catch (error) {
        console.error(error);
        return null;
    }
};
