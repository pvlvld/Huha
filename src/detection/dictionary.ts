import { readFileSync } from "node:fs";

// Russian-only word forms, one per line. This was a Trie until 2026-10; a Set does the same lookup faster and with less memory.
export function loadWords(path = "./data/ru_words.txt"): Set<string> {
    const words = new Set(readFileSync(path, "utf-8").split("\n"));
    words.delete(""); // the file ends with a newline
    return words;
}
