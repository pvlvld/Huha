export const IS_DEBUG = (): boolean =>
  !!process.env.DEBUG || process.argv.includes('DEBUG');

export const ALIAS = '!';

/** Time To Live in ms. */
export const DEFAULT_TTL = 60000;
