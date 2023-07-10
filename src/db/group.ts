import { Group, Prisma } from '@prisma/client';
import type * as DB from '../types/db';
import prisma from './prisma';
import { removeAdminsWithoutGroups } from './admin';

export const createGroupWithAdminsMany = async (
  group: DB.GroupInput,
  admins: Set<DB.AdminInput>
): Promise<Group | null> => {
  const { id, username, name, settings } = group;

  return await prisma.group
    .create({
      data: {
        id,
        settings,
        name,
        username,
        admins: {
          connectOrCreate: [...admins].map((admin) => ({
            where: { id: admin.id },
            create: {
              id: admin.id,
              name: admin.name,
              username: admin?.username,
              status: admin.status,
              has_moder_perm: admin.has_moder_perm,
            },
          })),
        },
      },
    })
    .catch((e) => {
      console.error(e);
      return null;
    });
};

export const update = async (
  group: DB.GroupInput,
  admins: Set<DB.AdminInput>
) => {
  const { id, username, name, settings } = group;

  return await prisma.group
    .update({
      where: { id },
      data: {
        name,
        settings,
        username,
        admins: {
          connectOrCreate: [...admins].map((admin) => ({
            where: { id: admin.id },
            create: {
              id: admin.id,
              name: admin.name,
              username: admin?.username,
              status: admin.status,
              has_moder_perm: admin.has_moder_perm,
            },
          })),
        },
      },
    })
    .catch((e) => {
      console.error(e);
      return null;
    });
};

export const get = async (id: bigint) => {
  return await prisma.group.findUnique({ where: { id } }).catch((e) => {
    console.error(e);
    return null;
  });
};

export const remove = async (id: bigint) => {
  await prisma.group.delete({ where: { id } }).catch((e) => {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      // Dont throw an error in case when admin to del is not found
      if (e.code === 'P2025') return;
    }
    console.error(e);
    return null;
  });
  await removeAdminsWithoutGroups();
  return null;
};
