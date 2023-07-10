import { type Group, Prisma } from '@prisma/client';
import { removeAdminsWithoutGroups } from './admin';
import prisma from './prisma';
import type * as DB from '../types/db';

export const upsertGroupWithAdminsMany = async (
  group: DB.GroupInput,
  admins: Set<DB.AdminInputWithPerm>
): Promise<Group | null> => {
  return await prisma.group
    .upsert({
      create: {
        ...group,
        admins: {
          connectOrCreate: [...admins].map((admin) => ({
            where: { id: Number(admin.id) },
            create: {
              has_moder_perm: admin.has_moder_perm,
              admin: { create: admin },
            },
          })),
        },
      },
      update: { ...group },
      where: { id: group.id },
    })
    .catch((e) => {
      console.error(e);
      return null;
    });
};

export const update = async (group: DB.GroupInput) => {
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
