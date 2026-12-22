import type { Chat } from "@grammyjs/types";

export type GroupChat =
    | (Chat.GroupChat & {
          type: "group" | "supergroup";
      })
    | (Chat.SupergroupChat & {
          type: "group" | "supergroup";
      });
