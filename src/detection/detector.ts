import {
    fixDisguisedLetters,
    fixSpaces,
    getUniqueWords,
    removeFalsePrepositions,
    removeQuoted,
} from "./clean";
import {
    hasBelarusianLetters,
    hasCzechLetters,
    hasPolishLetters,
    hasRussianLetters,
    hasUkrainianLetters,
} from "./letters";
import { isHoholWord, isPreposition } from "./rules";
import { translitToCyrillic } from "./translit";

// The part of the chat settings that detection reads.
export interface IDetectionSettings {
    ru_translit: boolean;
    ru_vocabulary: boolean;
    ru_preposition: boolean;
    restrict_hohol: boolean;
    ignore_quoted: boolean;
    ignore_ua_letters: boolean;
    ignore_bel_letters: boolean;
    ignore_pol_letters: boolean;
    ignore_cze_letters: boolean;
    ignore_preposition_if_ua_letters: boolean;
    ru_threshold_type: "number" | "percent";
    ru_threshold: number;
}

export interface IVerdict {
    isRussian: boolean;
    // What was found, in the order it was found: the warning shows the first ones.
    words: string[];
    // The text as it was checked: lowercased and cleaned.
    text: string;
}

export interface IDetectorDeps {
    // Lowercase Russian words. Read on every call, so words can be added and removed at runtime.
    words: ReadonlySet<string>;
}

function prepareText(message: string, settings: IDetectionSettings) {
    let text = fixSpaces(message.toLowerCase());
    if (settings.ru_translit) text = fixDisguisedLetters(text);
    if (settings.ru_preposition) text = removeFalsePrepositions(text);
    if (settings.ignore_quoted) text = removeQuoted(text);
    return text;
}

// A letter of a language the chat has chosen to let through.
function isExempt(text: string, settings: IDetectionSettings) {
    return (
        (settings.ignore_ua_letters && hasUkrainianLetters(text)) ||
        (settings.ignore_bel_letters && hasBelarusianLetters(text)) ||
        (settings.ignore_pol_letters && hasPolishLetters(text)) ||
        (settings.ignore_cze_letters && hasCzechLetters(text))
    );
}

function isAboveThreshold(total: number, found: number, settings: IDetectionSettings) {
    switch (settings.ru_threshold_type) {
        case "number":
            return found >= settings.ru_threshold;
        case "percent":
            return (found / total) * 100 >= settings.ru_threshold;
        default:
            return false;
    }
}

export function createDetector({ words: dictionary }: IDetectorDeps) {
    return function detect(message: string, settings: IDetectionSettings): IVerdict {
        const text = prepareText(message, settings);
        if (text.length === 0 || isExempt(text, settings))
            return { isRussian: false, words: [], text };

        const unique = getUniqueWords(text);
        const found = new Set<string>();

        // Words are cut out of the text, so if the text has no Russian letters, no word has.
        if (hasRussianLetters(text)) {
            for (const word of unique) if (hasRussianLetters(word)) found.add(word);
        }

        if (settings.ru_vocabulary) {
            for (const word of unique) if (dictionary.has(word)) found.add(word);
        }

        if (
            settings.ru_preposition &&
            !(settings.ignore_preposition_if_ua_letters && hasUkrainianLetters(text))
        ) {
            for (let i = 0; i < unique.length; i++)
                if (isPreposition(unique, i)) found.add(unique[i]);
        }

        if (settings.restrict_hohol) {
            for (const word of unique) if (isHoholWord(word)) found.add(word);
        }

        // Translit is the slowest step, so only when nothing else has decided yet.
        if (
            settings.ru_translit &&
            settings.ru_vocabulary &&
            !isAboveThreshold(unique.length, found.size, settings)
        ) {
            for (const word of unique) {
                const cyrillic = translitToCyrillic(word);
                if (dictionary.has(cyrillic)) found.add(cyrillic);
            }
        }

        return {
            isRussian: isAboveThreshold(unique.length, found.size, settings),
            words: [...found],
            text,
        };
    };
}
