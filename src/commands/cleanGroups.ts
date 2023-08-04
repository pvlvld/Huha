import { GrammyError } from 'grammy';
import { bot } from '../bot';
import prisma from '../db/prisma';
import sleep from '../utils/sleep';
import { removeAdminsWithoutGroups } from '../db/admin';

export async function cleanGroups() {
  let delGroupsCounter = 0;

  const groups = await prisma.group.findMany({ select: { id: true } });

  console.log(`Found ${groups.length} groups. Start cleaning!`);

  for (let group of groups) {
    bot.api.getChat(Number(group.id)).catch((error: GrammyError) => {
      if (error.description !== 'Bad Request: chat not found') {
        console.log(error);
        return;
      }

      prisma.group.delete({ where: { id: group.id } }).catch(() => {});
      console.log(`Deleted group ${group.id}`);
      delGroupsCounter++;
      sleep(500);
    });
  }

  console.log(
    `Finished group cleaning!\n\nBefore: ${groups.length}\nAfter:${
      groups.length - delGroupsCounter
    }\nDeleted:${delGroupsCounter}`
  );
  removeAdminsWithoutGroups();
}
