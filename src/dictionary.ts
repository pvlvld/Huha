import { loadWords } from "./detection";
import { markColdStart } from "./utils/perfMetrics";

// The one copy in the process: the detector reads it, !t edits it.
export const ruWords = loadWords();
markColdStart("dictionary built");
