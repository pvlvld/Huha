import CyrillicToTranslit from 'cyrillic-to-translit-js';

const cyrillicToTranslit = CyrillicToTranslit({ preset: 'ru' });

export function translitToCyrillic(words: string[]): string[] {
  return words.map((word) => cyrillicToTranslit.reverse(word));
}
