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
  can_delete_messages: boolean;
  groups?: GroupInput[];
}
