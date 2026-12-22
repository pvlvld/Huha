import { getClickableName } from "../helpers/getClickableName";

type TemplateMap = {
  [template: string]: string | ((...args: any[]) => string);
};

export const TEMPLATE_MAP: TemplateMap = {
  "%NAME%": getClickableName,
  "%POLINA_RULES%": '<a href="https://t.me/c/1610224897/326265">правилами</a>'
} as const;
