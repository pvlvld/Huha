import { logger } from "../../core/logger";
import { Prisma, type Group } from "@prisma/client";
import prisma from "../../infra/prisma";
import type { IGroupInput, IAdminRecord } from "./chats.types";
import { splitRecord } from "./admins.repository";
import { stringify } from "../../core/stringify";
import config from "../../config";

const DEBUG = config.DB_DEBUG;

export const upsertGroupWithAdminsMany = async (
    group: IGroupInput,
    admins: Iterable<IAdminRecord>,
): Promise<Group | null> => {
    if (DEBUG) {
        logger.info(`group.upsertGroupWithAdminsMany\n${stringify(group)}\n`);
    }

    return await prisma.group
        .upsert({
            create: {
                ...group,
                admins: {
                    connectOrCreate: [...admins].map((record) => {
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
            // A count of 0 means Telegram did not tell, so the stored one stays.
            update: { ...group, member_count: group.member_count || undefined },
            where: { id: group.id },
        })
        .catch((e) => {
            logger.error(e);
            return null;
        });
};

export const update = async (group: IGroupInput) => {
    if (DEBUG) {
        logger.info(`group.update ${stringify(group)}`);
    }

    const { id, username, name, settings, member_count } = group;

    return await prisma.group
        .update({
            where: { id },
            data: {
                name,
                settings,
                username,
                member_count: member_count || undefined,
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
