export interface BaseInput {
  id: number;
  username?: string;
}

export interface GroupInput extends BaseInput {
  settings: string;
  admins?: AdminInput[];
}

export interface AdminInput extends BaseInput {
  status: 'creator' | 'administrator';
  can_delete_messages: boolean;
  groups?: GroupInput[];
}
