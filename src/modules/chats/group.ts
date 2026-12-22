import { logger } from "../../core/logger";
import { type Group, Prisma } from "@prisma/client";
import prisma from "../../infra/prisma";
import type * as DB from "./db.types";
import { removeAdminsWithoutGroups } from "./admin";
import { stringify } from "../../core/stringify";
import type { Api } from "grammy";
import config from "../../config";

const DEBUG = config.DB_DEBUG;

export const upsertGroupWithAdminsMany = async (
    group: DB.GroupInput,
    admins: Iterable<DB.AdminInputWithPerm>,
): Promise<Group | null> => {
    if (DEBUG) {
        logger.info(`group.upsertGroupWithAdminsMany\n${stringify(group)}\n`);
    }

    return await prisma.group
        .upsert({
            create: {
                ...group,
                admins: {
                    connectOrCreate: [...admins].map((admin) => ({
                        where: {
                            adminId_groupId: { adminId: admin.id, groupId: group.id },
                        },
                        create: {
                            status: admin.status,
                            has_moder_perm: admin.has_moder_perm,
                            admin: {
                                // remove has_moder_perm & status fields from admin
                                connectOrCreate: {
                                    where: { id: admin.id },
                                    create: (({ has_moder_perm, status, ...o }) => o)(admin),
                                },
                            },
                        },
                    })),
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

export const update = async (group: DB.GroupInput) => {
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

    await prisma.group.delete({ where: { id } }).catch((e) => {
        if (e instanceof Prisma.PrismaClientKnownRequestError) {
            // Dont throw an error in case when admin to del is not found
            // if (e.code === 'P2025') return;
        }
        logger.error(e);
        return null;
    });

    removeAdminsWithoutGroups();
    return null;
};

export const getGroupsCount = async () => {
    if (DEBUG) {
        logger.info(`group.getGroupsCount`);
    }

    return await prisma.group.count().catch((e) => {
        logger.error(e);
        return null;
    });
};

export const updateGroupsMemberCount = async (api: Api) => {
    try {
        const groups_id = await prisma.group.findMany({ select: { id: true } });

        for (let group of groups_id) {
            const group_members_count = await api
                .getChatMemberCount(Number(group.id))
                .catch(() => 0);

            if (group_members_count === 0) continue;

            await prisma.group
                .update({
                    where: { id: group.id },
                    data: { member_count: group_members_count },
                })
                .catch(() => {});
        }

        return true;
    } catch (e) {
        api.sendMessage(config.DADDY, `updateGroupsMemberCount error:\n${e}`).catch(() => {});
        logger.error(e);

        return false;
    }
};

type MemberCountSum = [{ sum: BigInt }];
export const getTotalMembersCount = async () => {
    if (DEBUG) {
        logger.info(`group.getTotalMembersCount`);
    }

    try {
        const member_count =
            (await prisma.$queryRaw`SELECT SUM("member_count") FROM "Group"`) as MemberCountSum;
        return Number(member_count[0].sum);
    } catch (e) {
        logger.error(e);
        return 0;
    }
};
