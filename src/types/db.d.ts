export interface BaseInput {
  id: number;
  username?: string;
}

export interface GroupInput extends BaseInput {
  name: string;
  settings: string;
  admins?: AdminInput[];
}

export interface AdminInput extends BaseInput {
  name: string;
  status: 'creator' | 'administrator';
  has_moder_perm: boolean;
  groups?: GroupInput[];
}
