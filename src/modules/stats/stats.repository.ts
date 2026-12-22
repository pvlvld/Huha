import { logger } from "../../core/logger";
import prisma from "../../infra/prisma";
import config from "../../config";
import type { Stats } from "@prisma/client";
import { stringify } from "../../core/stringify";

const DEBUG = config.DB_DEBUG;

export type StatsInput = Stats;

export const create = async (stats: StatsInput) => {
    if (DEBUG) {
        logger.info(`stats.create ${stringify(stats)}`);
    }

    try {
        return await prisma.stats.create({ data: stats });
    } catch (error) {
        logger.info(error);
        return null;
    }
};

export const update = async (stats: StatsInput) => {
    if (DEBUG) {
        logger.info(`stats.update ${stringify(stats)}`);
    }

    try {
        return await prisma.stats.update({
            where: { day: stats.day },
            data: stats,
        });
    } catch (error) {
        logger.error(error);
        return null;
    }
};

export const get = async (date: Date) => {
    if (DEBUG) {
        logger.info(`stats.get ${stringify(date)}`);
    }

    try {
        return await prisma.stats.findFirst({
            where: { day: date },
        });
    } catch (error) {
        logger.error(error);
        return null;
    }
};

export const upsert = async (stats: StatsInput) => {
    if (DEBUG) {
        logger.info(`stats.upsert ${stringify(stats)}`);
    }

    try {
        const isAlreadyExist = !!(await prisma.stats.findFirst({
            where: { day: stats.day },
            select: { day: true },
        }));

        if (isAlreadyExist) {
            logger.info("Status date exist. Update.");
            return await update(stats);
        }
        logger.info("Status date not exist. Create.");
        return await create(stats);
    } catch (error) {
        logger.error(error);
        return null;
    }
};
