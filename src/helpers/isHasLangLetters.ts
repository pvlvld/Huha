import LANG_LETTERS from "../consts/langLetters";

type LanguageKey = keyof typeof LANG_LETTERS;

function createIsHasLetters() {
    // Every letter is a single UTF-16 code unit, so includes() gives the same answer
    // as building a Set of the text's characters, without the per-character allocations.
    const check = (lang_letters: string[], text: string) =>
        lang_letters.some((l) => text.includes(l));

    const isHasLetters: Record<LanguageKey, (text: string) => boolean> = {} as any;

    Object.entries(LANG_LETTERS).forEach(([key, value]) => {
        const langKey = key as LanguageKey;
        isHasLetters[langKey] = (text: string) => check(value, text);
    });

    return isHasLetters;
}

const isHasLetters = createIsHasLetters();

export default isHasLetters;
