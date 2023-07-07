import { Admin, Prisma } from '@prisma/client';
import type * as DB from '../types/db';
import prisma from './prisma';

export const create = async (admin: DB.AdminInput) => {
  const { id, status, username, name, has_moder_perm } = admin;

  return await prisma.admin
    .create({
      data: {
        id: id,
        name: name,
        username: username,
        status: status,
        has_moder_perm: has_moder_perm,
      },
    })
    .catch((e) => {
      console.error(e);
      return null;
    });
};

export const createAdminWithGroup = async (
  admin: DB.AdminInput,
  group: DB.GroupInput
): Promise<Admin | null> => {
  const { id, status, username, name, has_moder_perm } = admin;

  return await prisma.admin
    .create({
      data: {
        id,
        username,
        name,
        status,
        has_moder_perm,
        groups: {
          connectOrCreate: {
            where: { id: group.id },
            create: {
              id: group.id,
              settings: group.settings,
              username: group?.username,
              name: group.name,
            },
          },
        },
      },
    })
    .catch((e) => {
      console.error(e);
      return null;
    });
};

export const createAdminAndConnectGroup = async (
  admin: DB.AdminInput,
  group_id: number
): Promise<Admin | null> => {
  const { id, status, username, name, has_moder_perm } = admin;

  return await prisma.admin
    .create({
      data: {
        id,
        username,
        name,
        status,
        has_moder_perm,
        groups: {
          connect: {
            id: group_id,
          },
        },
      },
    })
    .catch((e) => {
      console.error(e);
      return null;
    });
};

export const upsertWithGroup = async (
  admin: DB.AdminInput,
  group: DB.GroupInput
): Promise<Admin | null> => {
  const { id, name, username, settings } = group;
  const AdminObject = {
    ...admin,
    groups: {
      connectOrCreate: {
        where: { id },
        create: { id, name, username, settings },
      },
    },
  };

  return await prisma.admin
    .upsert({
      create: AdminObject,
      update: AdminObject,
      where: { id: admin.id },
    })
    .catch((e) => {
      console.error(e);
      return null;
    });
};

export const update = async (admin: DB.AdminInput) => {
  const { id, status, username, name, has_moder_perm } = admin;

  return await prisma.admin
    .update({
      where: { id },
      data: {
        username,
        status,
        name,
        has_moder_perm,
      },
    })
    .catch((e) => {
      console.error(e);
      return null;
    });
};

export const get = async (admin_id: number) =>
  await prisma.admin.findUnique({ where: { id: admin_id } }).catch((e) => {
    console.error(e);
    return null;
  });

export const getManyWithPerm = async (group_id: bigint) => {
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
          username: atg.admin.status,
          status: atg.admin.status,
          has_moder_perm: atg.has_moder_perm,
        } as AdminInputWithPerm)
    );
  } catch (e) {
    console.error(e);
    return [] as AdminInputWithPerm[];
  }
};

export const getAdminGroups = async (admin_id: bigint): Promise<Group[]> => {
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
    return [] as Group[];
  }
};

export const remove = async (id: number) => {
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
