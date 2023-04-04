import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

export const IS_DEBUG = (): boolean =>
  process.env.DEBUG === 'true' || process.argv.includes('DEBUG');

if (!process.env.BOT_TOKEN) throw new Error('Token required');
if (!process.env.BOT_ID) throw new Error('Bot id required');

export const BOT_TOKEN = process.env.BOT_TOKEN;

export const DOMAIN = process.env.DOMAIN || undefined;

export const BOT_URL = DOMAIN + BOT_TOKEN;

export const ENV =
  process.env.NODE_ENV === 'production' ? 'production' : 'development';

export const ALIAS = '!';

/** Time To Live in ms. */
export const DEFAULT_TTL = 30000;

export const DADDY = parseInt(process.env.DADDY || '-1', 10);

export const BOT_ID = parseInt(process.env.BOT_ID);
