import { ALIAS } from '../consts/const';

export function getCommandRegExp(command: string): RegExp {
  return new RegExp(`^(${ALIAS}${command})$`, 'i');
}
