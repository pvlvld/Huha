// Rules that pick words by their spelling or position, without the dictionary.

const PREPOSITIONS = new Set(["и", "с", "к"]);
const HOHOL_STARTS = ["хохл", "хохол", "хахл"];

export function isPreposition(words: string[], index: number) {
    const word = words[index];

    // A letter that is the whole message is left alone.
    if (words.length === 1 || word.length !== 1) return false;

    // Not next to another single letter: that is a word spelled out letter by letter.
    if (words[index + 1]?.length === 1 || words[index - 1]?.length === 1) return false;

    // Nor "к" for thousands and "с" for seconds after a number.
    if ((word === "к" || word === "с") && !isNaN(parseInt(words[index - 1] ?? ""))) return false;

    return PREPOSITIONS.has(word);
}

export function isHoholWord(word: string) {
    return HOHOL_STARTS.some((start) => word.startsWith(start));
}
