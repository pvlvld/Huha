import { type Admin, type Group } from '@prisma/client';

export type GroupInput = Group;

export type GroupInputWithoutSettings = Omit<Group, 'settings'>;

export type AdminInput = Admin;

export type AdminInputWithPerm = Omit<Admin, 'status'> & {
  status: 'creator' | 'administrator';
  has_moder_perm: boolean;
};
