export const is_debug = (): boolean =>
  !!process.env.DEBUG || process.argv.includes('DEBUG');

export const alias = '!';
