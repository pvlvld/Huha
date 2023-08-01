import { Admin, Prisma } from '@prisma/client';
import type { AdminInput, AdminInputWithPerm, GroupInput } from '../types/db';
import prisma from './prisma';

const DEBUG = process.env.DEBUG;

export const createAdminWithGroup = async (
  adminWithPerm: AdminInputWithPerm,
  group: GroupInput
) => {
  if (DEBUG) {
    console.log(
      `admin.createAdminWithGroup\n${JSON.stringify(
        adminWithPerm
      )}\n${JSON.stringify(group)}`
    );
  }

  const { has_moder_perm, status } = adminWithPerm;
  const admin = (({ has_moder_perm, status, ...o }) => o)(adminWithPerm);

  try {
    return await prisma.adminToGroup.create({
      data: {
        has_moder_perm,
        status,
        group: { connectOrCreate: { where: { id: group.id }, create: group } },
        admin: { connectOrCreate: { where: { id: admin.id }, create: admin } },
      },
    });
  } catch (e) {
    console.error(e);
  }
};

// Return type: Promise<Required<Prisma.AdminToGroupUncheckedUpdateInput>>
export const upsertAdminWithGroup = async (
  adminWithPerm: AdminInputWithPerm,
  group: GroupInput
) => {
  const { has_moder_perm, status } = adminWithPerm;
  const admin = (({ has_moder_perm, status, ...o }) => o)(adminWithPerm);
  const admin_to_group = await prisma.adminToGroup.findFirst({
    where: { groupId: group.id, adminId: admin.id },
  });

  if (DEBUG) {
    console.log(
      `admin.upsertAdminWithGroup\n${JSON.stringify(
        adminWithPerm
      )}\n${JSON.stringify(group)}\natg:${JSON.stringify(admin_to_group)}`
    );
  }

  if (!admin_to_group) {
    await createAdminWithGroup(adminWithPerm, group);
    return;
  }

  try {
    return await prisma.adminToGroup.upsert({
      create: {
        has_moder_perm,
        status,

        admin: {
          connectOrCreate: {
            where: { id: admin.id },
            create: admin,
          },
        },

        group: {
          connectOrCreate: {
            where: { id: group.id },
            create: group,
          },
        },
      },

      update: {
        has_moder_perm,
        admin: { update: admin },
        group: { update: group },
      },

      where: { id: admin_to_group?.id },
    });
  } catch (e) {
    console.error(e);
    return {} as Required<Prisma.AdminToGroupUncheckedUpdateInput>;
  }
};

export const get = async (admin_id: bigint) => {
  if (DEBUG) {
    console.log(`admin.get\n${admin_id}`);
  }

  await prisma.admin.findUnique({ where: { id: admin_id } }).catch((e) => {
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
): Promise<GroupInput[]> => {
  if (DEBUG) {
    console.log(`admin.getAdminGroups\n${admin_id}`);
  }

  try {
    return await prisma.$queryRaw`
    SELECT
      "Group".id,
      "Group".name,
      "Group".username,
      "Group".settings
    FROM
      "Group"
    JOIN
      "AdminToGroup" ON "Group".id = "AdminToGroup"."groupId"
    WHERE
      "AdminToGroup"."adminId" = ${admin_id}
  `;
  } catch (e) {
    console.error(e);
    return [] as GroupInput[];
  }
};

export const remove = async (id: bigint) => {
  if (DEBUG) {
    console.log(`admin.remove\n${id}`);
  }

  await prisma.admin.delete({ where: { id } }).catch((e) => {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      // Dont throw an error in case when admin to del is not found
      if (e.code === 'P2025') return;
    }
    console.error(e);
    return null;
  });
};

export const removeAdminsWithoutGroups = async (): Promise<boolean> => {
  if (DEBUG) {
    console.log(`admin.removeAdminsWithoutGroups`);
  }

  const adminsWithoutGroups = await prisma.admin
    .findMany({
      where: { groups: { none: {} } },
    })
    .catch((e) => {
      console.error(e);
    });

  if (!adminsWithoutGroups) return false;

  await Promise.all(
    adminsWithoutGroups.map(async (admin) => {
      return await prisma.admin.delete({
        where: { id: admin.id },
      });
    })
  ).catch((e) => {
    console.log(e);
    return false;
  });
  return true;
};
