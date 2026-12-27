import CyrillicToTranslit from "cyrillic-to-translit-js";

const cyrillicToTranslit = CyrillicToTranslit({ preset: "ru" });

// Each Cyrillic letter and the characters that pass for it. Text is lowercased first, so a letter may
// be here for the look of its capital (b, h, ν). Latin and Armenian ones count only next to Cyrillic
// letters: read this way, English "cop" would be Russian "сор".
const LOOKALIKES = {
    а: "⍺αaɑᴀӑӓ",
    б: "δƃ",
    в: "βϐbʙ",
    г: "rᴦѓ",
    е: "εϵeɛᴇѐӗ",
    з: "ɜʒ",
    и: "υuᴎսѝӣӥ",
    к: "κϰkᴋќ",
    л: "λʌᴧᴫ",
    м: "μmᴍʍ",
    н: "hʜհ",
    о: "θοσoᴏøɵօӧө",
    п: "ηπϖnᴨո",
    р: "ρϱᴩpᴘҏ",
    с: "ϲςcᴄҫ",
    т: "τtᴛҭ",
    у: "γyɣʏүӯӱӳ",
    ф: "φϕ",
    х: "χxꭓҳ",
    ш: "ωɯա",
    ь: "ƅ",
    я: "ᴙ",
    // Not "и": Ukrainians type a Latin "i" for "і", and "кiт" must not become Russian "кит".
    і: "iɪı",
};
const CYRILLIC_BY_LOOKALIKE = new Map(
    Object.entries(LOOKALIKES).flatMap(([cyrillic, lookalikes]) =>
        Array.from(lookalikes, (lookalike) => [lookalike, cyrillic] as const),
    ),
);
const LOOKALIKE_REGEXP = new RegExp(`[${Object.values(LOOKALIKES).join("")}]`, "g");
const LATIN_OR_ARMENIAN = /[\p{sc=Latin}\p{sc=Armenian}]/u;
const CYRILLIC = /\p{sc=Cyrillic}/u;
// Nothing to read differently: most words of a chat, so they leave early.
const PLAIN_WORD = /^[а-яёіїєґ-]*$/;
// Plain translit, the other common case.
const PLAIN_LATIN = /^[a-z+-]*$/;
// Fullwidth and mathematical letters ("𝐩𝐫𝐢𝐯𝐞𝐭"), which NFKC turns into ordinary ones.
// Not the letterlike symbols: the "ℹ" of an emoji would become "i", then Russian "и".
const STYLED_LETTERS = /[\uff01-\uff5e\u{1d400}-\u{1d7ff}]/u;
// Digits that pass for letters. Only between Cyrillic ones: "3d", "а4", "covid19" stay as they are.
const DIGIT_LOOKALIKES: Record<string, string> = { 0: "о", 3: "з", 4: "ч", 6: "б" };
const DIGIT_REGEXP = /(?<=[а-яё])[0346](?=[а-яё])/g;

// Only after the given letters: "й", "ї" and "ё" are a letter with a mark too.
function removeAccents(word: string, after: RegExp) {
    return word.normalize("NFD").replace(after, "").normalize();
}
const GREEK = /\p{sc=Greek}/u;
const GREEK_ACCENTS = /(?<=\p{sc=Greek})\p{M}+/gu;
const FOREIGN_ACCENTS = /(?<=[\p{sc=Greek}\p{sc=Latin}])\p{M}+/gu;

function replaceLookalikes(word: string, nextToCyrillic: boolean) {
    return word.replace(LOOKALIKE_REGEXP, (letter) =>
        nextToCyrillic || !LATIN_OR_ARMENIAN.test(letter)
            ? CYRILLIC_BY_LOOKALIKE.get(letter)!
            : letter,
    );
}

// Characters on which cyrillicToTranslit.reverse() can do anything but copy the character:
// letters its lookup tables use (Latin), and characters whose lower/upper case round trip
// differs (titlecase digraphs, Greek titlecase, Kelvin, Ohm, Ångström, ẞ, İ, ϴ).
// Found by an exhaustive check over every code unit and code point against cyrillic-to-translit-js 3.2.1:
// for a word without these characters reverse(word) === word.normalize(), so the slow per-character loop is skipped.
// The version is pinned in package.json for this reason: re-run the check before upgrading it.
const TRANSLIT_CHARS =
    /[a-zA-Z\u0130\u01c5\u01c8\u01cb\u01f2\u03f4\u1e9e\u1f88-\u1f8f\u1f98-\u1f9f\u1fa8-\u1faf\u1fbc\u1fcc\u1ffc\u2126\u212a\u212b]/;

// Latin letters are read by their sound.
function readPhonetically(word: string) {
    const plain = GREEK.test(word) ? removeAccents(word, GREEK_ACCENTS) : word;
    const replaced = replaceLookalikes(plain, false);
    const normalized = replaced.normalize();
    return TRANSLIT_CHARS.test(normalized) ? cyrillicToTranslit.reverse(replaced) : normalized;
}

// Next to Cyrillic letters, Latin ones are read by their look, unless one of them looks like nothing.
function readPart(part: string) {
    if (!CYRILLIC.test(part)) return readPhonetically(part);
    let read = replaceLookalikes(removeAccents(part, FOREIGN_ACCENTS), true);
    if (LATIN_OR_ARMENIAN.test(read)) read = readPhonetically(part);
    return read.replace(DIGIT_REGEXP, (digit) => DIGIT_LOOKALIKES[digit]);
}

// Reads a word typed with foreign or lookalike characters as Cyrillic.
export function translitToCyrillic(word: string): string {
    if (PLAIN_WORD.test(word)) return word;
    if (PLAIN_LATIN.test(word)) return cyrillicToTranslit.reverse(word);
    const unstyled = STYLED_LETTERS.test(word) ? word.normalize("NFKC").toLowerCase() : word;
    // Part by part: in "top-менеджер" the English half is not a disguise.
    return unstyled
        .split(/([+-])/)
        .map(readPart)
        .join("");
}
