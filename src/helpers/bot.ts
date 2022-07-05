import { Bot } from 'grammy';
import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

if (process.env.BOT_TOKEN === undefined) throw new Error('Token required');

export const bot = new Bot(process.env.BOT_TOKEN);
