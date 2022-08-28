import { getClickableUsername } from '../handlers/getClickableUsername';

export const TEMPLATE_MAP: {
  [template: string]: string | ((...args: any[]) => string);
} = {
  '%TEMPLATE%': 'EXAMPLE', //example
  '%USERNAME%': getClickableUsername,
} as const;
