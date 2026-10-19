import CyrillicToTranslit from "cyrillic-to-translit-js";

const cyrillicToTranslit = CyrillicToTranslit({ preset: "ru" });

const greecToUKMap = {
    "⍺": "а",
    α: "а",
    β: "в",
    γ: "у",
    δ: "б",
    η: "п",
    θ: "о",
    κ: "к",
    λ: "л",
    ο: "о",
    π: "п",
    ρ: "р",
    σ: "о",
    τ: "т",
    φ: "ф",
    χ: "х",
    ω: "ш",
} as Record<string, string>;

function greecToUK(words: string[]) {
    let l = "";
    for (let i = 0; i < words.length; i++) {
        for (let j = 0; j < words[i].length; j++) {
            l = greecToUKMap[words[i][j]];
            if (l === undefined) continue;
            words[i] = words[i].replaceAll(words[i][j], l);
        }
    }
}

// Characters on which cyrillicToTranslit.reverse() can do anything but copy the character:
// letters its lookup tables use (Latin), and characters whose lower/upper case round trip
// differs (titlecase digraphs, Greek titlecase, Kelvin, Ohm, Ångström, ẞ, İ, ϴ).
// Found by an exhaustive check over every code unit and code point against cyrillic-to-translit-js 3.2.1:
// for a word without these characters reverse(word) === word.normalize(), so the slow per-character loop is skipped.
// The version is pinned in package.json for this reason: re-run the check before upgrading it.
const TRANSLIT_CHARS =
    /[a-zA-Z\u0130\u01c5\u01c8\u01cb\u01f2\u03f4\u1e9e\u1f88-\u1f8f\u1f98-\u1f9f\u1fa8-\u1faf\u1fbc\u1fcc\u1ffc\u2126\u212a\u212b]/;

function reverseTranslit(word: string): string {
    const normalized = word.normalize();
    return TRANSLIT_CHARS.test(normalized) ? cyrillicToTranslit.reverse(word) : normalized;
}

export function translitToCyrillic(words: string[]): string[] {
    greecToUK(words);
    return words.map(reverseTranslit);
}
