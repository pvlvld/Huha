import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

export const IS_DEBUG = (): boolean =>
  !!process.env.DEBUG || process.argv.includes('DEBUG');

if (!process.env.BOT_TOKEN) throw new Error('Token required');

export const BOT_TOKEN = process.env.BOT_TOKEN;

if (!process.env.MY_URL) throw new Error('URL required');

export const MyURL = process.env.MY_URL;

export const BOT_URL = process.env.MY_URL + BOT_TOKEN;

export const ENV =
  process.env.NODE_ENV === 'production' ? 'production' : 'development';

export const ALIAS = '!';

/** Time To Live in ms. */
export const DEFAULT_TTL = 60000;
