import { getClickableName } from "../helpers/getClickableName";

type TemplateMap = {
    [template: string]: string | ((...args: any[]) => string);
};

export const TEMPLATE_MAP: TemplateMap = {
    "%NAME%": getClickableName,
} as const;
