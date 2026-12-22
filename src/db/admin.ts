import { Prisma } from "@prisma/client";
import type { AdminInputWithPerm, GroupInput } from "../types/db";
import prisma from "./prisma";
import { stringify } from "../utils/stringify";

const DEBUG = process.env.DEBUG;

export const createAdminWithGroup = async (adminWithPerm: AdminInputWithPerm, group: GroupInput) => {
    if (DEBUG) {
        console.log(`admin.createAdminWithGroup\n${stringify(adminWithPerm)}\n${stringify(group)}`);
    }

    const { has_moder_perm, status } = adminWithPerm;
    const admin = (({ has_moder_perm, status, ...o }) => o)(adminWithPerm);

    // First check if admin exists
    const existingAdmin = await prisma.admin.findUnique({
        where: { id: admin.id }
    });

    // Create or connect admin based on existence
    const adminData = existingAdmin 
        ? { connect: { id: admin.id } }
        : { create: admin };

    return await prisma.adminToGroup.create({
        data: {
            has_moder_perm,
            status,
            group: { connectOrCreate: { where: { id: group.id }, create: group } },
            admin: adminData,
        },
    });
};

export const getAllAdminId = async () => {
    if (DEBUG) {
        console.log(`group.getAllAdminId`);
    }

    return await prisma.admin.findMany({ select: { id: true } });
};

export const updateAdminWithGroup = async (adminWithPerm: AdminInputWithPerm, group: GroupInput) => {
    if (DEBUG) {
        console.log(`admin.updateAdminWithGroup\n${stringify(adminWithPerm)}\n${stringify(group)}`);
    }

    const { has_moder_perm, status } = adminWithPerm;
    const admin = (({ has_moder_perm, status, ...o }) => o)(adminWithPerm);

    await prisma.adminToGroup.update({
        data: {
            status,
            has_moder_perm,
            admin: { connectOrCreate: { where: { id: admin.id }, create: admin } },
            group: { connectOrCreate: { where: { id: group.id }, create: group } },
        },
        where: {
            adminId_groupId: { adminId: adminWithPerm.id, groupId: group.id },
        },
    });
};

// Return type: Promise<Required<Prisma.AdminToGroupUncheckedUpdateInput>>
export const upsertAdminWithGroup = async (adminWithPerm: AdminInputWithPerm, group: GroupInput, retries = 2) => {
    //TODO: fix duplicates in db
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
            console.error(e);
        }
    }
};

export const get = async (admin_id: bigint) => {
    if (DEBUG) {
        console.log(`admin.get\n${admin_id}`);
    }

    return await prisma.admin.findUnique({ where: { id: admin_id } }).catch((e) => {
        console.error(e);
        return null;
    });
};

export const getManyWithPerm = async (group_id: bigint) => {
    if (DEBUG) {
        console.log(`admin.getManyWithPerm\n${group_id}`);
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
                } as AdminInputWithPerm)
        );
    } catch (e) {
        console.error(e);
        return [] as AdminInputWithPerm[];
    }
};

export const getAdminGroups = async (
    admin_id: bigint
): Promise<(GroupInput & Pick<AdminInputWithPerm, "status" | "has_moder_perm">)[]> => {
    if (DEBUG) {
        console.log(`admin.getAdminGroups\n${admin_id}`);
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
        console.error(e);
        return [];
    }
};

export const setModerPerm = async (admin_id: bigint, group_id: bigint, has_moder_perm: boolean) => {
    await prisma.adminToGroup
        .updateMany({ where: { adminId: admin_id, groupId: group_id }, data: { has_moder_perm } })
        .catch((e) => console.error(e));
};

export const remove = async (admin_id: bigint, chat_id: bigint) => {
    if (DEBUG) {
        console.log(`admin.remove\n${admin_id}`);
    }

    await prisma.adminToGroup
        .delete({
            where: { adminId_groupId: { adminId: Number(admin_id), groupId: Number(chat_id) } },
        })
        .catch((e) => {
            if (e instanceof Prisma.PrismaClientKnownRequestError) {
                // Dont throw an error in case when admin to del is not found
                if (e.code === "P2025") return;
            }
            console.error(e);
            return null;
        });
};

export const removeAdminsWithoutGroups = async (): Promise<boolean> => {
    if (DEBUG) {
        console.log(`admin.removeAdminsWithoutGroups`);
    }

    // One statement, so that nobody can get a group between the check and the delete.
    return await prisma.admin
        .deleteMany({ where: { groups: { none: {} } } })
        .then(() => true)
        .catch((e) => {
            console.error(e);
            return false;
        });
};
