import { shareRunning } from "../../core/cache";
import type { MyGroupContext } from "../../core/context";
import { logger } from "../../core/logger";
import CACHE from "./cache";
import { casBannedText } from "./moderation.texts";
import { isSenderAdmin } from "./permissions";

const CAS_API = "https://api.cas.chat/check?user_id=";

type ICASResponse =
    | { ok: false }
    | {
          ok: true;
          description?: string;
          result: {
              reasons: number[];
              offenses: number;
              messages: string[] | null;
              time_added: string;
          };
      };

/** Bans a sender that Combot Anti-Spam lists. True if their message was removed for it. */
export async function enforceCas(ctx: MyGroupContext): Promise<boolean> {
    if (!ctx.chat.settings.cas_check || (await isSenderAdmin(ctx))) return false;
    const { id, first_name, last_name } = ctx.from!;
    if (!(await checkCAS(id))) return false;

    logger.info(
        `CAS restricted user ${id} (${first_name} ${last_name || ""}) in chat ${ctx.chat.id}`,
    );
    const ban = ctx.banChatMember(id).catch(() => false);
    ctx.deleteMessage().catch(() => {});
    if (!(await ban)) return true;
    ctx.reply(casBannedText(id, first_name), {
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
        reply_parameters: {
            message_id: ctx.msg?.message_id || -1,
            allow_sending_without_reply: true,
        },
    }).catch(() => {});
    return true;
}

const sharedLookup = shareRunning<number, boolean>();

function checkCAS(user_id: number): boolean | Promise<boolean> {
    // A negative id is a channel: CAS lists only people.
    if (user_id < 0) return false;
    return CACHE.cas.get(user_id) ?? sharedLookup(user_id, () => lookUpCAS(user_id));
}

async function lookUpCAS(user_id: number) {
    const res = await fetchCAS(user_id);
    // A failed lookup says nothing about the user, so ask again next time.
    if (!res) return false;
    const isListed = res.ok && res.result.reasons?.length > 0;
    CACHE.cas.set(user_id, isListed);
    return isListed;
}

async function fetchCAS(user_id: number): Promise<ICASResponse | undefined> {
    try {
        // Moderation waits for the answer, so a CAS that hangs must not hold the messages for long.
        const res = (await fetch(CAS_API + user_id, { signal: AbortSignal.timeout(3000) }).then(
            (response) => response.json(),
        )) as ICASResponse;
        return typeof res?.ok === "boolean" ? res : undefined;
    } catch (error) {
        logger.error("CAS fetch error:", error);
    }
}
