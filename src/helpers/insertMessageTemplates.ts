import type { MyContext } from "../types/context";
import { TEMPLATE_MAP } from "../consts/templateMap";

// Not an optimal solution (bad at all). Can work a lot faster with a long string.

// https://github.com/microsoft/TypeScript/issues/37663
type Fn = (...args: unknown[]) => unknown;

function getValue<
  Provided,
  T = Provided extends Fn ? ReturnType<Provided> : Provided,
>(valueOrFn: Provided, ctx: MyContext): T {
  return typeof valueOrFn === "function" ? valueOrFn(ctx) : valueOrFn;
}

export function insertMessageTemplate(message: string, ctx: MyContext): string {
  let messageWithInsertedTemplate = message;
  for (let template in TEMPLATE_MAP) {
    messageWithInsertedTemplate = messageWithInsertedTemplate.replaceAll(
      template,
      getValue(TEMPLATE_MAP[template], ctx),
    );
  }

  return messageWithInsertedTemplate;
}
