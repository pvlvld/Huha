import type { ChatSettingsKeys } from "../types/settings";
import botPermissionsToErrorMap from "../consts/botPermissionsToErrorMap";
import botSettingsToPermissionMap from "../consts/botSettingsToPermissionMap";
import getBotPermissions from "./getBotPermissions";
import type { Api } from "grammy";

async function getBotPermissionForSettingInfo(
    api: Api,
    bot_id: number,
    chat_id: number | bigint,
    setting: ChatSettingsKeys,
) {
    const permissionName = botSettingsToPermissionMap.get(setting as any);
    if (permissionName) {
        const permissions = await getBotPermissions(api, bot_id, chat_id);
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
