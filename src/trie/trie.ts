import { getWords } from "./getWords";
const Trie = require("./trie-module");

export const trie = new Trie(getWords());
trie.remove("");
