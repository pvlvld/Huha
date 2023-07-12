import { getClickableName } from '../helpers/getClickableName';

type TemplateMap = {
  [template: string]: string | ((...args: any[]) => string);
};

export const TEMPLATE_MAP: TemplateMap = {
  '%TEMPLATE%': 'EXAMPLE', //example
  '%NAME%': getClickableName,
  '%POLINA_RULES%': '[правилами](https://t.me/c/1610224897/326265)',
} as const;
