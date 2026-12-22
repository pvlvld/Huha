import type { ChatSettingsKeys } from "../types/settings";
import botPermissionsToErrorMap from "../consts/botPermissionsToErrorMap";
import botSettingsToPermissionMap from "../consts/botSettingsToPermissionMap";
import getBotPermissions from "./getBotPermissions";

async function getBotPermissionForSettingInfo(chat_id: number | bigint, setting: ChatSettingsKeys) {
    const permissionName = botSettingsToPermissionMap.get(setting as any);
    if (permissionName) {
        const permissions = await getBotPermissions(chat_id);
        return {
            hasPermission: Boolean(permissions[permissionName]),
            permissionName,
            errorMessage: botPermissionsToErrorMap.get(permissionName),
        };
    }

    return {
        hasPermission: false,
        permissionName: undefined,
        errorMessage: undefined,
    };
}

export default getBotPermissionForSettingInfo;
