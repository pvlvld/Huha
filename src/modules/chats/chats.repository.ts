import { logger } from "../../core/logger";
import { Prisma, type Group } from "@prisma/client";
import prisma from "../../infra/prisma";
import type { IGroupInput, IAdminRecord } from "./chats.types";
import { splitRecord } from "./admins.repository";
import { stringify } from "../../core/stringify";
import config from "../../config";

const DEBUG = config.DEBUG;

export const upsertGroupWithAdminsMany = async (
    group: IGroupInput,
    admins: Iterable<IAdminRecord>,
    retries = 2,
): Promise<Group | null> => {
    const records = [...admins];
    if (DEBUG) {
        logger.info(`group.upsertGroupWithAdminsMany\n${stringify(group)}\n`);
    }

    return await prisma.group
        .upsert({
            create: {
                ...group,
                admins: {
                    connectOrCreate: records.map((record) => {
                        const { admin, role } = splitRecord(record);
                        return {
                            where: { adminId_groupId: { adminId: record.id, groupId: group.id } },
                            create: {
                                ...role,
                                admin: {
                                    connectOrCreate: { where: { id: record.id }, create: admin },
                                },
                            },
                        };
                    }),
                },
            },
            update: group,
            where: { id: group.id },
        })
        .catch((e) => {
            // Someone else inserted the same admin or group first. It exists now, so the next try finds it.
            if (retries && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002")
                return upsertGroupWithAdminsMany(group, records, retries - 1);
            logger.error(e);
            return null;
        });
};

export const update = async (group: IGroupInput) => {
    if (DEBUG) {
        logger.info(`group.update ${stringify(group)}`);
    }

    const { id, username, name, settings } = group;

    return await prisma.group
        .update({
            where: { id },
            data: {
                name,
                settings,
                username,
            },
        })
        .catch((e) => {
            logger.error(e);
            return null;
        });
};

export const get = async (id: bigint) => {
    if (DEBUG) {
        logger.info(`group.get ${id}`);
    }

    // Errors are not caught here: a failed read must not look like a missing group.
    return await prisma.group.findUnique({ where: { id } });
};

export const remove = async (id: bigint) => {
    if (DEBUG) {
        logger.info(`group.remove ${id}`);
    }

    // Whoever removes groups cleans up the admins left without any, once.
    await prisma.group.delete({ where: { id } }).catch((e) => logger.error(e));
    return null;
};

export const rename = async (id: bigint, name: string) => {
    await prisma.group.update({ where: { id }, data: { name } }).catch((e) => {
        // A chat that is not stored has no title to change.
        if (!(e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2025")) throw e;
    });
};
