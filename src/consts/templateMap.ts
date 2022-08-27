import { getClickableUsername } from '../handlers/getClickableUsername';

export const TEMPLATE_MAP: { [template: string]: string | ((att: any) => {}) } =
  {
    '%TEMPLATE%': 'EXAMPLE', //example
    '%USERNAME%': getClickableUsername,
  };
