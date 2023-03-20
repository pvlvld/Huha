export interface MyBot extends Bot {
  daddy: number;
}

export type GroupTextContext = Filter<
  ChatTypeContext<Context, 'group' | 'supergroup'>,
  ':text' | 'edited_message:text' | ':caption'
>;
