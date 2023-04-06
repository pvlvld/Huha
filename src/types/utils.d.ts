export type ExcludeNonBooleanProperties<T> = Pick<
  T,
  {
    [K in keyof T]: T[K] extends boolean ? K : never;
  }[keyof T]
>;

export type PossiblyValues<T> = T[keyof T];

export type Writeable<T> = { -readonly [P in keyof T]: T[P] };
