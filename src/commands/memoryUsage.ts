import type { MyContext } from "../types/context";

const byteToMb = (byte: number) => Math.round(byte / 1024 / 1024);

function getMsg(memUsage: NodeJS.MemoryUsage) {
  return `
    rss: ${byteToMb(memUsage.rss)}mb,\nheapTotal: ${byteToMb(
      memUsage.heapTotal,
    )}mb,\nheapUsed: ${byteToMb(memUsage.heapUsed)}mb,\nexternal: ${byteToMb(
      memUsage.external,
    )}mb
  `;
}

export async function memoryUsage(ctx: MyContext) {
  ctx.reply(getMsg(process.memoryUsage()));
  ctx.deleteMessage();
}

export default memoryUsage;
