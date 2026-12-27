import { readFileSync } from "node:fs";
import { saveLine } from "../../infra/list-file";

/** One entry per line, "#" starts a comment. */
export function parseList(text: string): Set<string> {
    const entries = new Set(text.split("\n").map((line) => line.split("#", 1)[0].trim()));
    entries.delete("");
    return entries;
}

const loadList = (path: string) => parseList(readFileSync(path, "utf-8"));

const STICKER_SETS_PATH = "./data/blocked_sticker_sets.txt";
export const RU_STICKERS = loadList(STICKER_SETS_PATH);
export const RU_GIFS = loadList("./data/blocked_gifs.txt");

export async function banStickerSet(name: string) {
    if (RU_STICKERS.has(name)) return;
    await saveLine(STICKER_SETS_PATH, name, "add");
    RU_STICKERS.add(name);
}
