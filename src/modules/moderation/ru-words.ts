import { loadWords } from "../../detection";
import { saveLine } from "../../infra/list-file";

// The one copy in the process: the detector reads it, !t edits it.
const PATH = "./data/ru_words.txt";
export const ruWords = loadWords(PATH);

// Saved first: what cannot be saved must not seem to work until the restart.
export async function addRuWord(word: string) {
    if (ruWords.has(word)) return;
    await saveLine(PATH, word, "add");
    ruWords.add(word);
}

export async function removeRuWord(word: string) {
    if (!ruWords.has(word)) return;
    await saveLine(PATH, word, "remove");
    ruWords.delete(word);
}
