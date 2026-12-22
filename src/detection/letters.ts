// Letters that tell the languages apart. Lowercase only: the text is lowercased first.
export const hasUkrainianLetters = (text: string) => /[іїєґ]/.test(text);
export const hasRussianLetters = (text: string) => /[ыэёъ]/.test(text);
export const hasBelarusianLetters = (text: string) => /ў/.test(text);
export const hasPolishLetters = (text: string) => /[ąćęłńóśźż]/.test(text);
export const hasCzechLetters = (text: string) => /[áčďéěíňóřšťúůýž]/.test(text);
