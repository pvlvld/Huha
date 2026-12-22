import { logger } from "../../core/logger";
import { Prisma } from "@prisma/client";
import type { IGroupInput, IAdminRecord } from "./chats.types";
import prisma from "../../infra/prisma";
import config from "../../config";
import { stringify } from "../../core/stringify";

const DEBUG = config.DB_DEBUG;

/** The record as its two rows: the person, and their role in one chat. */
export function splitRecord({ status, has_moder_perm, ...admin }: IAdminRecord) {
    return { admin, role: { status, has_moder_perm } };
}

const createAdminWithGroup = async (adminWithPerm: IAdminRecord, group: IGroupInput) => {
    if (DEBUG) {
        logger.info(`admin.createAdminWithGroup\n${stringify(adminWithPerm)}\n${stringify(group)}`);
    }

    const { admin, role } = splitRecord(adminWithPerm);

    // First check if admin exists
    const existingAdmin = await prisma.admin.findUnique({
        where: { id: admin.id },
    });

    // Create or connect admin based on existence
    const adminData = existingAdmin ? { connect: { id: admin.id } } : { create: admin };

    return await prisma.adminToGroup.create({
        data: {
            ...role,
            group: { connectOrCreate: { where: { id: group.id }, create: group } },
            admin: adminData,
        },
    });
};

const updateAdminWithGroup = async (adminWithPerm: IAdminRecord, group: IGroupInput) => {
    if (DEBUG) {
        logger.info(`admin.updateAdminWithGroup\n${stringify(adminWithPerm)}\n${stringify(group)}`);
    }

    const { admin, role } = splitRecord(adminWithPerm);

    await prisma.adminToGroup.update({
        data: {
            ...role,
            admin: { connectOrCreate: { where: { id: admin.id }, create: admin } },
            group: { connectOrCreate: { where: { id: group.id }, create: group } },
        },
        where: {
            adminId_groupId: { adminId: adminWithPerm.id, groupId: group.id },
        },
    });
};

export const upsertAdminWithGroup = async (
    adminWithPerm: IAdminRecord,
    group: IGroupInput,
    retries = 2,
) => {
    const admin_to_group = await prisma.adminToGroup.findFirst({
        where: {
            adminId: adminWithPerm.id,
            groupId: group.id,
        },
    });

    // Connecting a known admin below does not change them, so their current name is saved here.
    await prisma.admin.updateMany({
        where: { id: adminWithPerm.id },
        data: { name: adminWithPerm.name, username: adminWithPerm.username },
    });

    if (admin_to_group) {
        await updateAdminWithGroup(adminWithPerm, group);
        return;
    }

    try {
        await createAdminWithGroup(adminWithPerm, group);
    } catch (e) {
        // Someone else inserted the same admin, group or link first. It exists now, so the next try connects it.
        if (retries && e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
            await upsertAdminWithGroup(adminWithPerm, group, retries - 1);
        } else {
            logger.error(e);
        }
    }
};

export const get = async (admin_id: bigint) => {
    if (DEBUG) {
        logger.info(`admin.get\n${admin_id}`);
    }

    return await prisma.admin.findUnique({ where: { id: admin_id } }).catch((e) => {
        logger.error(e);
        return null;
    });
};

export const getManyWithPerm = async (group_id: bigint) => {
    if (DEBUG) {
        logger.info(`admin.getManyWithPerm\n${group_id}`);
    }

    try {
        return (
            await prisma.adminToGroup.findMany({
                where: { groupId: group_id },
                include: { admin: true },
            })
        ).map(
            (atg) =>
                ({
                    id: atg.admin.id,
                    name: atg.admin.name,
                    username: atg.admin.username,
                    status: atg.status,
                    has_moder_perm: atg.has_moder_perm,
                }) as IAdminRecord,
        );
    } catch (e) {
        logger.error(e);
        return [] as IAdminRecord[];
    }
};

export const getAdminGroups = async (
    admin_id: bigint,
): Promise<
    (Omit<IGroupInput, "member_count"> & Pick<IAdminRecord, "status" | "has_moder_perm">)[]
> => {
    if (DEBUG) {
        logger.info(`admin.getAdminGroups\n${admin_id}`);
    }

    try {
        return await prisma.$queryRaw`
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
      "AdminToGroup"."adminId" = ${admin_id}
  `;
    } catch (e) {
        logger.error(e);
        return [];
    }
};

export const setModerPerm = async (admin_id: bigint, group_id: bigint, has_moder_perm: boolean) => {
    await prisma.adminToGroup
        .updateMany({ where: { adminId: admin_id, groupId: group_id }, data: { has_moder_perm } })
        .catch((e) => logger.error(e));
};

export const remove = async (admin_id: bigint, chat_id: bigint) => {
    if (DEBUG) {
        logger.info(`admin.remove\n${admin_id}`);
    }

    await prisma.adminToGroup
        .delete({
            where: { adminId_groupId: { adminId: admin_id, groupId: chat_id } },
        })
        .catch((e) => {
            if (e instanceof Prisma.PrismaClientKnownRequestError) {
                // Nothing to delete is not an error.
                if (e.code === "P2025") return;
            }
            logger.error(e);
        });
};

export const removeAllOfGroup = async (chat_id: bigint) => {
    if (DEBUG) {
        logger.info(`admin.removeAllOfGroup\n${chat_id}`);
    }

    await prisma.adminToGroup
        .deleteMany({ where: { groupId: chat_id } })
        .catch((e) => logger.error(e));
};

export const removeAdminsWithoutGroups = async (): Promise<boolean> => {
    if (DEBUG) {
        logger.info(`admin.removeAdminsWithoutGroups`);
    }

    // One statement, so that nobody can get a group between the check and the delete.
    return await prisma.admin
        .deleteMany({ where: { groups: { none: {} } } })
        .then(() => true)
        .catch((e) => {
            logger.error(e);
            return false;
        });
};
