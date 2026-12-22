import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import { getChatSettings, updateChatSettingsParam } from "../../../helpers/chatSettings";
import { STATUS_EMOJI } from "./utils";

const settings_ru_filter_threshold = new Menu<MyContext>("settings-ru-filter-threshold")
    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
        const chat_Settings = await getChatSettings(ctx.api, chat_id);
        const ru_threshold_type = chat_Settings.ru_threshold_type;
        const ru_threshold = chat_Settings.ru_threshold;

        range
            .text(
                `${
                    ru_threshold_type === "number"
                        ? `Кількість ${STATUS_EMOJI[1]}/ Відсоток`
                        : `Кількість / Відсоток ${STATUS_EMOJI[1]}`
                }`,
                async (ctx) => {
                    await updateChatSettingsParam(
                        ctx.api,
                        chat_id,
                        {
                            ru_threshold_type:
                                ru_threshold_type === "number" ? "percent" : "number",
                            // Inversed. If will turned in to the percent then set to 15(%) else to 1(word).
                            ru_threshold: ru_threshold_type === "number" ? 15 : 1,
                        },
                        BigInt(ctx.from.id),
                    );

                    ctx.menu.update();
                },
            )
            .row();

        switch (ru_threshold_type) {
            case "number":
                range
                    .text(`1${getStatusEmojiIfEqual(1)}`, async (ctx) => {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            { ru_threshold: 1 },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    })
                    .text(`2${getStatusEmojiIfEqual(2)}`, async (ctx) => {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            { ru_threshold: 2 },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    })
                    .text(`3${getStatusEmojiIfEqual(3)}`, async (ctx) => {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            { ru_threshold: 3 },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    })
                    .text(`4${getStatusEmojiIfEqual(4)}`, async (ctx) => {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            { ru_threshold: 4 },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    })
                    .text(`5${getStatusEmojiIfEqual(5)}`, async (ctx) => {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            { ru_threshold: 5 },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    })
                    .row();
                break;
            case "percent":
                range
                    .text(`Поріг: ${ru_threshold}%`)
                    .row()
                    .text("Змінити", async (ctx) => {
                        await ctx.reply(`Надішліть бажаний відсоток.\nid: ${chat_id}`, {
                            reply_markup: { force_reply: true },
                        });
                        await ctx.conversation.enter("askAndSetUserInputThreshold");
                    })
                    .row();
                break;
            default:
                break;
        }

        function getStatusEmojiIfEqual(treshold: number) {
            return ru_threshold === treshold ? " " + STATUS_EMOJI[1] : "";
        }

        return range;
    })
    .back("🔙 Назад");

export default settings_ru_filter_threshold;
