import type { MyContext } from "../types/context";
import { TEMPLATE_MAP } from "../consts/templateMap";

// Not an optimal solution (bad at all). Can work a lot faster with a long string.

// https://github.com/microsoft/TypeScript/issues/37663
type Fn = (...args: unknown[]) => unknown;

function getValue<Provided>(
    valueOrFn: Provided,
    ctx: MyContext,
): Provided extends Fn ? ReturnType<Provided> : Provided {
    return (typeof valueOrFn === "function" ? valueOrFn(ctx) : valueOrFn) as Provided extends Fn
        ? ReturnType<Provided>
        : Provided;
}

export function insertMessageTemplate(message: string, ctx: MyContext): string {
    let messageWithInsertedTemplate = message;
    for (let template in TEMPLATE_MAP) {
        const value = getValue(TEMPLATE_MAP[template], ctx);
        // A function, so that "$&" and the like in a name are not read as replacement patterns.
        messageWithInsertedTemplate = messageWithInsertedTemplate.replaceAll(template, () => value);
    }

    return messageWithInsertedTemplate;
}
