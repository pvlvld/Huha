import type { GroupTextContext, MyGroupContext } from "../../core/context";
import { SPAM_LINKS } from "./blocklists.repository";

/** `text` is lowercased. */
export function isSpam(ctx: GroupTextContext, text: string): boolean {
    for (const part of SPAM_LINKS.textOrHiddenLink) {
        if (text.includes(part)) return true;
        if (ctx.msg.entities?.some((e) => e.type === "text_link" && e.url?.includes(part)))
            return true;
    }
    for (const part of SPAM_LINKS.text) if (text.includes(part)) return true;
    return false;
}

/** For messages with a link: matched as written, not lowercased. */
export function isSpamUrlMessage(ctx: MyGroupContext): boolean {
    for (const part of SPAM_LINKS.urlMessage) if (ctx.txt?.includes(part)) return true;
    return false;
}

/** Looked for only in messages the language filter has checked. `text` is lowercased. */
export function removeLanguageCheckedSpam(ctx: GroupTextContext, text: string): boolean {
    for (const part of SPAM_LINKS.languageChecked) {
        if (!text.includes(part)) continue;
        ctx.deleteMessage().catch(() => {});
        return true;
    }
    return false;
}
