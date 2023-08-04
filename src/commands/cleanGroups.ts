import { GrammyError } from 'grammy';
import { bot } from '../bot';
import prisma from '../db/prisma';
import sleep from '../utils/sleep';
import { removeAdminsWithoutGroups } from '../db/admin';
import { DADDY } from '../consts/const';

export async function cleanGroups() {
  let delGroupsCounter = 0;

  const groups = await prisma.group.findMany({ select: { id: true } });

  console.log(`Found ${groups.length} groups. Start cleaning!`);

  for (let group of groups) {
    bot.api.getChat(Number(group.id)).catch((error: GrammyError) => {
      if (error.description.indexOf('Too Many Requests') !== -1) {
        const sleepTimeSeconds = parseInt(error.description);
        sleep((sleepTimeSeconds + 1) * 1000);
      }

      if (error.description.indexOf('chat not found')) {
        prisma.group.delete({ where: { id: group.id } }).catch(() => {});
        console.log(`Deleted group ${group.id}`);
        delGroupsCounter++;
      } else {
        console.log(error);
      }
    });
  }
  const resultMsg = `Finished group cleaning!\n\nBefore: ${
    groups.length
  }\nAfter:${groups.length - delGroupsCounter}\nDeleted:${delGroupsCounter}`;

  console.log(resultMsg);
  bot.api.sendMessage(DADDY, resultMsg);

  removeAdminsWithoutGroups();
}
