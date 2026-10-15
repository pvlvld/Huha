import { getWords } from "./getWords";
import { markColdStart } from "../utils/perfMetrics";

// Russian-only word forms. This was a Trie until 2026-10; a Set does the same lookup faster and with less memory.
export const ruWords = new Set(getWords());
ruWords.delete(""); // the file ends with a newline, same reason as the old trie.remove("")
markColdStart("dictionary built");
