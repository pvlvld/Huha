import { Context } from 'grammy';
import { TEMPLATE_MAP } from './../consts/templateMap';

// Not an optimal solution (bad at all). Can work a lot faster with a long string.
// Some problem with typing, so for now using @ts-ignore

export function insertTemplate(message: string, ctx: Context): string {
  let messageWithInsertedTemplate = message;
  for (let template in TEMPLATE_MAP) {
    messageWithInsertedTemplate = messageWithInsertedTemplate.replaceAll(
      template,
      typeof TEMPLATE_MAP[template] === 'function'
        ? /* @ts-ignore */
          TEMPLATE_MAP[template](ctx)
        : TEMPLATE_MAP[template]
    );
  }

  return messageWithInsertedTemplate;
}
