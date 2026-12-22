import config from "../../config";
import * as chatSettings from "./chat-settings.service";
import { parseCmdArgs } from "../../core/parseCmdArgs";
import { MyGroupContext } from "../../core/context";
import { BooleanSettingKey } from "./settings.types";

export async function toggleSetting_cmd(ctx: MyGroupContext) {
    if (ctx.from?.id !== config.DADDY) return;
    if (!ctx.msg?.text) return;

    const args = parseCmdArgs(ctx.msg.text);
    if (args.length < 2) return;

    const chatId = BigInt(args[0]);
    const setting = args[1] as BooleanSettingKey;

    if (!chatSettings.isBooleanKey(setting)) return;

    const status = await chatSettings.toggleSetting(ctx.api, chatId, setting);
    ctx.reply(`Toggled ${setting} to ${status}`);
}

export default toggleSetting_cmd;
