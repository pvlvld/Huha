import { expect, test } from "bun:test";
import { DEFAULT_CHAT_SETTINGS } from "../../../src/modules/chat-settings/chat-settings.defaults";
import { decodeChange } from "../../../src/modules/chat-settings/menu/change";
import {
    chatScreen,
    type IChatView,
    type ScreenId,
    span,
} from "../../../src/modules/chat-settings/menu/screens";
import { richButtons, richHtmlProblem } from "../../support/richHtml";

const VIEW: IChatView = {
    chat_id: -1_001_234_567_890,
    title: `Books & <3 "club"`,
    settings: DEFAULT_CHAT_SETTINGS,
    missing: ["can_delete_messages", "can_restrict_members", "can_invite_users"],
    others: { [-1_009_876_543_210]: "<Chess>" },
    inPrivate: false,
    bot_username: "test_bot",
};
const VIEWS: IChatView[] = [
    VIEW,
    { ...VIEW, inPrivate: true, missing: [], others: {} },
    {
        ...VIEW,
        settings: {
            ...DEFAULT_CHAT_SETTINGS,
            ru_preposition: true,
            ru_restrict_type: "mute",
            slow_mode: true,
            slow_mode_minutes: 70,
            reply_msg: ["Перша", "Друга"],
        },
    },
];

/** Every screen of a view that its buttons lead to. */
function crawl(view: IChatView): Map<string, string> {
    const seen = new Map<string, string>();
    const queue = ["home"];
    for (const address of queue) {
        if (seen.has(address)) continue;
        const [screen, arg] = address.split(":");
        const html = chatScreen(view, screen as ScreenId, arg);
        seen.set(address, html);
        for (const { data } of richButtons(html).flat()) {
            const to = data?.match(/^st:-\d+\/go:(.*)$/)?.[1];
            if (to) queue.push(to);
        }
    }
    return seen;
}

test("every screen is accepted by Telegram, and its folded blocks are sent closed", () => {
    for (const view of VIEWS) {
        const screens = crawl(view);
        expect(screens.size).toBeGreaterThan(9);
        for (const [address, html] of screens) {
            expect([address, richHtmlProblem(html)]).toEqual([address, undefined]);
            // The screen may be higher than the phone otherwise.
            expect(html).not.toContain("<details open");
        }
    }
});

test("every setting has a button, and every button's data is understood", () => {
    const changed = new Set<string>();
    for (const view of VIEWS)
        for (const html of crawl(view).values())
            for (const { data } of richButtons(html).flat()) {
                const change = data?.match(/\/s\.\w+:(.*)$/)?.[1];
                if (change === undefined) continue;
                const decoded = decodeChange(change);
                expect(decoded).toBeDefined();
                for (const key of Object.keys(decoded!)) changed.add(key);
            }

    // The texts have a screen of their own, and their limits are not for admins.
    const { reply_msg, reply_max_amount, reply_max_length, ...rest } = DEFAULT_CHAT_SETTINGS;
    expect([...changed].sort()).toEqual(Object.keys(rest).sort());
});

test.each([
    [0, "назавжди"],
    [45, "45 с"],
    [100, "1 хв 40 с"],
    [5400, "1 год 30 хв"],
    [86400, "1 день"],
    [90000, "1 дн. 1 год"],
    [604800, "7 днів"],
])("%i seconds are shown as %p", (seconds, text) => {
    expect(span(seconds)).toBe(text);
});
