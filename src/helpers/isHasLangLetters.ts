import LANG_LETTERS from "../consts/langLetters";

type LanguageKey = keyof typeof LANG_LETTERS;

function createIsHasLetters() {
    const check = (lang_letters: string[], msg_letters: Set<string>) =>
        lang_letters.some((l) => msg_letters.has(l));

    const isHasLetters: Record<LanguageKey, (msg_letters: Set<string>) => boolean> = {} as any;

    Object.entries(LANG_LETTERS).forEach(([key, value]) => {
        const langKey = key as LanguageKey;
        isHasLetters[langKey] = (msg_letters: Set<string>) => check(value, msg_letters);
    });

    return isHasLetters;
}

const isHasLetters = createIsHasLetters();

export default isHasLetters;
