import { getClickableUsername } from '../handlers/getClickableUsername';

type TemplateMap = {
  [template: string]: string | ((...args: any[]) => string);
};

export const TEMPLATE_MAP: TemplateMap = {
  '%TEMPLATE%': 'EXAMPLE', //example
  '%USERNAME%': getClickableUsername,
} as const;
