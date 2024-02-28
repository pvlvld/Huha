import type { AdminInput } from "../types/db";
import { getChatAdmins } from "./getChatAdmins";

export async function getChatOwner(
  chat_id: bigint,
): Promise<AdminInput | undefined> {
  const admins = await getChatAdmins(chat_id);
  return [...admins].find((user) => user.status === "creator") || undefined;
}
