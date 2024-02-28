import type { GroupAdministratorPermissions } from "../types/chatAdmin";

const botPermissionsToErrorMap = new Map<
  keyof GroupAdministratorPermissions | undefined,
  string
>();

botPermissionsToErrorMap.set(
  "can_delete_messages",
  "Боту потрібні права на видалення повідомлень.",
);

botPermissionsToErrorMap.set(
  "can_restrict_members",
  "Боту потрібні права на обмеження учасників.",
);

botPermissionsToErrorMap.set(
  "can_invite_users",
  "Боту потрібні права на запрошення учасників.",
);

export default botPermissionsToErrorMap;
