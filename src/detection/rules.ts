// Rules that pick words by their spelling or position, without the dictionary.

const PREPOSITIONS = new Set(["и", "с", "к"]);
const HOHOL_STARTS = ["хохл", "хохол", "хахл"];

export function isPreposition(words: string[], index: number) {
    const word = words[index];

    // A letter that is the whole message is left alone.
    if (words.length === 1 || word.length !== 1) return false;

    // false if previous or next word 1 letter length
    if (words[index + 1]?.length === 1 || words[index - 1]?.length === 1) return false;

    //The exception for the case is when each letter in the word is
    //written through space or it is the letter "K" for thousand / letter "C" for seconds
    if ((word === "к" || word === "с") && !isNaN(parseInt(words[index - 1] ?? ""))) return false;

    return PREPOSITIONS.has(word);
}

export function isHoholWord(word: string) {
    return HOHOL_STARTS.some((start) => word.startsWith(start));
}
