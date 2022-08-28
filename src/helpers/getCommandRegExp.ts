import { alias } from '../consts/const';

export function getCommandRegExp(command: string): RegExp {
  return new RegExp(`^(${alias}${command})$`, 'i');
}
