import { GrammyError } from "grammy";
import { bot } from "../bot";
import prisma from "../db/prisma";
import sleep from "../utils/sleep";
import { removeAdminsWithoutGroups } from "../db/admin";
import { DADDY } from "../consts/const";

export async function cleanGroups() {
  let delGroupsCounter = 0;

  const groups = await prisma.group.findMany({ select: { id: true } });

  console.log(`Found ${groups.length} groups. Start cleaning!`);

  for (let i = 0; i < groups.length; i++) {
    if (await isBotLeft(Number(groups[i].id))) {
      delGroupsCounter++;
      await prisma.group
        .delete({ where: { id: groups[i].id } })
        .catch(() => {});
      console.log(`Deleted group ${groups[i].id}`);
    }
  }

  const resultMsg = `Finished group cleaning!\n\nBefore: ${
    groups.length
  }\nAfter:${groups.length - delGroupsCounter}\nDeleted:${delGroupsCounter}`;

  console.log(resultMsg);
  bot.api.sendMessage(DADDY, resultMsg);

  removeAdminsWithoutGroups();
}

async function isBotLeft(chat_id: number): Promise<boolean> {
  try {
    return !(await bot.api.getChat(chat_id));
  } catch (error) {
    if (!(error instanceof GrammyError)) {
      console.error(error);
      return false;
    }

    if (error.description.includes("chat not found")) {
      return true;
    }

    if (error.description.includes("retry after")) {
      const sleepTimeSeconds = parseInt(error.description);
      console.log(`sleep for ${sleepTimeSeconds + 1}s`);
      await sleep((sleepTimeSeconds + 1) * 1000);

      return isBotLeft(chat_id);
    }
  }
  return false;
}
