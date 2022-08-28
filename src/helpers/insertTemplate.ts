import { Context } from 'grammy';
import { TEMPLATE_MAP } from './../consts/templateMap';

// Not an optimal solution (bad at all). Can work a lot faster with a long string.
// Some problem with typing, so for now using @ts-ignore

// https://github.com/microsoft/TypeScript/issues/37663
type Fn = (...args: unknown[]) => unknown;

function getValue<
  Provided,
  T = Provided extends Fn ? ReturnType<Provided> : Provided
>(valueOrFn: Provided, ctx: Context): T {
  return typeof valueOrFn === 'function' ? valueOrFn(ctx) : valueOrFn;
}

export function insertTemplate(message: string, ctx: Context): string {
  let messageWithInsertedTemplate = message;
  for (let template in TEMPLATE_MAP) {
    messageWithInsertedTemplate = messageWithInsertedTemplate.replaceAll(
      template,
      getValue(TEMPLATE_MAP[template], ctx)
    );
  }

  return messageWithInsertedTemplate;
}
/* @ts-ignore */
