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

function stupid(w: string) {
    return w.replace(/ьı/, "ы");
}

export function translitToCyrillic(words: string[]): string[] {
    greecToUK(words);
    return words.map((word) => cyrillicToTranslit.reverse(word)).map(stupid);
}
