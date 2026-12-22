import { loadWords } from "../../detection";
import { markColdStart } from "./perf-metrics.service";

// The one copy in the process: the detector reads it, !t edits it.
export const ruWords = loadWords();
markColdStart("dictionary built");

export const addRuWord = (word: string) => void ruWords.add(word);
export const removeRuWord = (word: string) => void ruWords.delete(word);
