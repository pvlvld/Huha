import CyrillicToTranslit from "cyrillic-to-translit-js";

const cyrillicToTranslit = CyrillicToTranslit({ preset: "ru" });

// Greek letters that look like Cyrillic ones.
const GREEK_TO_CYRILLIC: Record<string, string> = {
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
};
const GREEK_REGEXP = new RegExp(`[${Object.keys(GREEK_TO_CYRILLIC).join("")}]`, "g");

// Characters on which cyrillicToTranslit.reverse() can do anything but copy the character:
// letters its lookup tables use (Latin), and characters whose lower/upper case round trip
// differs (titlecase digraphs, Greek titlecase, Kelvin, Ohm, Ångström, ẞ, İ, ϴ).
// Found by an exhaustive check over every code unit and code point against cyrillic-to-translit-js 3.2.1:
// for a word without these characters reverse(word) === word.normalize(), so the slow per-character loop is skipped.
// The version is pinned in package.json for this reason: re-run the check before upgrading it.
const TRANSLIT_CHARS =
    /[a-zA-Z\u0130\u01c5\u01c8\u01cb\u01f2\u03f4\u1e9e\u1f88-\u1f8f\u1f98-\u1f9f\u1fa8-\u1faf\u1fbc\u1fcc\u1ffc\u2126\u212a\u212b]/;

// Reads a word typed with Latin or Greek letters as Cyrillic.
export function translitToCyrillic(word: string): string {
    const replaced = word.replace(GREEK_REGEXP, (letter) => GREEK_TO_CYRILLIC[letter]);
    const normalized = replaced.normalize();
    return TRANSLIT_CHARS.test(normalized) ? cyrillicToTranslit.reverse(replaced) : normalized;
}
