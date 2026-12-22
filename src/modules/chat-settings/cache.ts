import type { ChatSettings } from "./settings.types";
import { TtlCache } from "../../core/cache";

/** The resolved settings of a chat, frozen. */
export const settingsCache = new TtlCache<ChatSettings>();
