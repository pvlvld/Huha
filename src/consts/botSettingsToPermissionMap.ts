import type { GroupAdministratorPermissions } from '../types/chatAdmin';

export type AvailableSettingKeysToPerm =
  | 'ru_remove'
  | 'reply_remove'
  | 'reply_ttl'
  | 'join_allow_uk'
  | 'join_allow_other'
  | 'join_decline_ru'
  | 'ru_restrict_type'
  | 'ru_restrict_time'
  | 'media_restrict_type'
  | 'media_restrict_time'
  | 'ban_raiders'
  | 'raid_mode';

const botSettingsToPermissionMap = new Map<
  AvailableSettingKeysToPerm,
  keyof GroupAdministratorPermissions
>();

botSettingsToPermissionMap.set('ru_remove', 'can_delete_messages');
botSettingsToPermissionMap.set('reply_remove', 'can_delete_messages');
botSettingsToPermissionMap.set('reply_ttl', 'can_delete_messages');

botSettingsToPermissionMap.set('join_allow_uk', 'can_invite_users');
botSettingsToPermissionMap.set('join_allow_other', 'can_invite_users');
botSettingsToPermissionMap.set('join_decline_ru', 'can_invite_users');

botSettingsToPermissionMap.set('ru_restrict_type', 'can_restrict_members');
botSettingsToPermissionMap.set('ru_restrict_time', 'can_restrict_members');
botSettingsToPermissionMap.set('media_restrict_type', 'can_restrict_members');
botSettingsToPermissionMap.set('media_restrict_time', 'can_restrict_members');

botSettingsToPermissionMap.set('ban_raiders', 'can_restrict_members');
botSettingsToPermissionMap.set('raid_mode', 'can_restrict_members');

export default botSettingsToPermissionMap;
