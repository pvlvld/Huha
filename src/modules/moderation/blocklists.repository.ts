import { readFileSync } from "node:fs";
import spamLinks from "../../../data/spam_links.json";

/** One entry per line, "#" starts a comment. */
export function parseList(text: string): Set<string> {
    const entries = new Set(text.split("\n").map((line) => line.split("#", 1)[0].trim()));
    entries.delete("");
    return entries;
}

const loadList = (path: string) => parseList(readFileSync(path, "utf-8"));

export const RU_STICKERS = loadList("./data/blocked_sticker_sets.txt");
export const RU_GIFS = loadList("./data/blocked_gifs.txt");

export const banStickerSet = (name: string) => void RU_STICKERS.add(name);

/** Substrings of spam links, grouped by where each kind is looked for. */
export const SPAM_LINKS = {
    textOrHiddenLink: new Set(spamLinks.textOrHiddenLink),
    text: new Set(spamLinks.text),
    urlMessage: new Set(spamLinks.urlMessage),
    languageChecked: new Set(spamLinks.languageChecked),
};
