import { ALIAS } from "../consts/const";

export function getCommandRegExp(command: string): RegExp {
    // Not \b: it knows ASCII only, so "!delі" would still run "!del".
    return new RegExp(`^(${ALIAS}${command})(?!\\S)`, "i");
}
