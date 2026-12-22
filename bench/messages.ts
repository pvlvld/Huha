/** A fixed set of chat messages: the same seed always gives the same texts. */

const WORDS = {
    uk: "привіт всім як справи сьогодні вчора дуже добре дякую будь ласка хтось знає де можна подивитися нову серію мені здається що це чудово але треба трохи почекати друзі вечір ранок місто робота їжа кіно книга погода".split(
        " ",
    ),
    ru: "привет всем как дела сегодня вчера очень хорошо спасибо пожалуйста кто-нибудь знает где можно посмотреть новую серию мне кажется что это отлично но надо немного подождать ребята вечер утро город работа еда кино книга погода".split(
        " ",
    ),
    translit:
        "privet vsem kak dela segodnya vchera ochen horosho spasibo pozhaluysta kto znaet gde mozhno posmotret novuyu seriyu mne kazhetsya chto eto otlichno no nado nemnogo podozhdat rebyata".split(
            " ",
        ),
};

const EXTRAS = [
    "https://example.org/watch?v=abc123&t=42",
    "t.me/example_channel/15",
    "www.example.com/сторінка",
    "@some_username",
    "@another_user_2024",
    "«это цитата из чужого сообщения»",
    '"він написав: что происходит"',
    "C++",
    "с.Боярка",
    ":)",
];

const KINDS = ["uk", "ru", "mixed", "translit"] as const;

/** mulberry32 */
function random(seed: number) {
    return (below: number) => {
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return (((t ^ (t >>> 14)) >>> 0) / 2 ** 32) * below;
    };
}

/** Every kind of language, short and long in turn, some with links, quotes and usernames. */
export function generateMessages(count: number, seed = 1): string[] {
    const next = random(seed);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(next(list.length))];
    return Array.from({ length: count }, (_, i) => {
        const kind = KINDS[i % KINDS.length];
        const long = Math.floor(i / KINDS.length) % 2 === 1;
        const length = 1 + Math.floor(long ? 40 + next(120) : next(8));
        const words = Array.from({ length }, () => {
            if (next(1) < 0.04) return pick(EXTRAS);
            const language = kind === "mixed" ? pick(["uk", "ru", "translit"] as const) : kind;
            return pick(WORDS[language]) + (next(1) < 0.1 ? pick([",", ".", "!", "?", "\n"]) : "");
        });
        return words.join(" ");
    });
}
