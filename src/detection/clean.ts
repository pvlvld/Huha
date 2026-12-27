// Text preparation. Everything here gets lowercased text.

// Characters that look like a space and are used to glue or split words.
const SPACE_LIKE_REGEXP = /[\u1160\u2000-\u2005\u2007-\u200a\u3000]/g;

export function fixSpaces(text: string) {
    return text.replace(SPACE_LIKE_REGEXP, " ");
}

// Soft hyphens, zero-width and direction characters, and combining marks: invisible or barely visible,
// they cut a word in two. NFC goes first, so "й", "ї" and "ё" typed with a separate mark survive.
// The Hangul fillers are blank, yet count as letters.
const HIDDEN_REGEXP = /[\p{Cf}\p{Mn}\p{Me}\u115f\u3164\uffa0]/gu;

export function fixDisguisedLetters(text: string) {
    // Most messages hide nothing: they pay one scan, not a normalization too.
    if (text.search(HIDDEN_REGEXP) !== -1) text = text.normalize().replace(HIDDEN_REGEXP, "");
    // "ьı" is a way to type "ы" without the letter itself.
    return text.replace(/ьı/g, "ы");
}

// Removes what would pass for the Russian preposition "с" but is not one.
export function removeFalsePrepositions(text: string) {
    return (
        text
            // Only a "с" that is not part of a word: "сейчас)" is not a smile.
            .replace(/:с(?!\p{L})|(?<!\p{L})с[:)]/giu, " ")
            // Copyright sign typed with letters.
            .replace(/\(с\)/gi, " ")
            // Village names, eg с.Боярка
            .replace(/с\.\p{Script=Cyrillic}+/giu, " ")
    );
}

// A "..." quote (a doubled "" inside does not end it) or a «...» quote without other guillemets inside.
// Non-greedy per pair, so text between two quotes is kept; repeated until nothing changes to peel nested «...«...»...».
const QUOTED_REGEXP = /"(?:""|[^"])*"|«[^«»]*»/g;

export function removeQuoted(text: string) {
    let prev: string;
    do {
        prev = text;
        text = text.replace(QUOTED_REGEXP, " ");
    } while (text !== prev);
    return text;
}

// A link runs until the next whitespace.
const URL_REGEXP = /\bhttps?:\/\/\S+|\bt\.me\/\S+|\bwww\.\S+/g;

// A word is a run of digits, letters, "+" or "-". Same words as replacing every other character
// with a space and splitting on whitespace, in one pass. Keep the "i" flag: with "u" it makes
// characters that case-fold to a letter (U+0345) count as letters, as the old replace() did.
const WORD_REGEXP = /[\d\p{L}+-]+/giu;

// Unique words in order of first appearance, without apostrophes, usernames and links.
export function getUniqueWords(text: string): string[] {
    const cleaned = text
        .replace(/[`']/g, "")
        .replace(/@\w*/g, " ")
        // C# / C++ typed with a Cyrillic "С" would leave "с" behind as a Russian preposition.
        .replaceAll("с#", " ")
        .replaceAll("с++", " ")
        .replace(URL_REGEXP, " ");
    return [...new Set(cleaned.match(WORD_REGEXP))];
}
