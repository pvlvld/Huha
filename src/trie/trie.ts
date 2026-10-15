import { getWords } from "./getWords";
import { markColdStart } from "../utils/perfMetrics";
const Trie = require("./trie-module");

export const trie = new Trie(getWords());
trie.remove("");
markColdStart("dictionary built");
