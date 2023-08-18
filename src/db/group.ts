import { type Group, Prisma } from '@prisma/client';
import prisma from './prisma';
import type * as DB from '../types/db';
import { removeAdminsWithoutGroups } from './admin';
import { stringify } from '../utils/stringify';

const DEBUG = process.env.DEBUG;

export const upsertGroupWithAdminsMany = async (
  group: DB.GroupInput,
  admins: Set<DB.AdminInputWithPerm>
): Promise<Group | null> => {
  if (DEBUG) {
    console.log(`group.upsertGroupWithAdminsMany\n${stringify(group)}\n`);
  }

  return await prisma.group
    .upsert({
      create: {
        ...group,
        admins: {
          connectOrCreate: [...admins].map((admin) => ({
            where: { id: Number(admin.id) },
            create: {
              status: admin.status,
              has_moder_perm: admin.has_moder_perm,
              admin: {
                // remove has_moder_perm & status fields from admin
                create: (({ has_moder_perm, status, ...o }) => o)(admin),
              },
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
  if (DEBUG) {
    console.log(`group.update ${stringify(group)}`);
  }

  const { id, username, name, settings, member_count } = group;

  return await prisma.group
    .update({
      where: { id },
      data: {
        name,
        settings,
        username,
        member_count,
      },
    })
    .catch((e) => {
      console.error(e);
      return null;
    });
};

export const get = async (id: bigint) => {
  if (DEBUG) {
    console.log(`group.get ${id}`);
  }

  return await prisma.group.findUnique({ where: { id } }).catch((e) => {
    console.error(e);
    return null;
  });
};

export const remove = async (id: bigint) => {
  if (DEBUG) {
    console.log(`group.remove ${id}`);
  }

  await prisma.group.delete({ where: { id } }).catch((e) => {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      // Dont throw an error in case when admin to del is not found
      // if (e.code === 'P2025') return;
    }
    console.error(e);
    return null;
  });

  removeAdminsWithoutGroups();
  return null;
};

export const getGroupsCount = async () => {
  if (DEBUG) {
    console.log(`group.getGroupsCount`);
  }

  return await prisma.group.count().catch((e) => {
    console.error(e);
    return null;
  });
};

type MemberCountSum = [{ sum: BigInt }];
export const getTotalMembersCount = async () => {
  if (DEBUG) {
    console.log(`group.getTotalMembersCount`);
  }

  try {
    const member_count =
      (await prisma.$queryRaw`SELECT SUM("member_count") FROM "Group"`) as MemberCountSum;
    return Number(member_count[0].sum);
  } catch (e) {
    console.error(e);
    return 0;
  }
};
