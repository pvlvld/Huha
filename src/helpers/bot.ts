import { Context, Telegraf } from 'telegraf';
import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

if (process.env.BOT_TOKEN === undefined) throw new Error('Token required');

export const bot = new Telegraf(process.env.BOT_TOKEN) as Telegraf<Context>;  
