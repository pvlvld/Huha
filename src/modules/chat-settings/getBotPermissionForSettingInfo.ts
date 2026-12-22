import type { ChatSettingsKeys } from "./settings.types";
import botPermissionsToErrorMap from "./botPermissionsToErrorMap";
import botSettingsToPermissionMap from "./botSettingsToPermissionMap";
import getBotPermissions from "../chats/getBotPermissions";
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
