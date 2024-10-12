import * as fs from "fs";
import path from "path";

// function replace(word: string) {
//   for (const [key, value] of Object.entries(abc_num_map)) {
//     word = word.replace(key, value || key);
//   }
//   return word;
// }

// const abc_num_map = {
//   а: 'a',
//   б: 'b',
//   в: 'v',
//   г: 'g',
//   д: 'd',
//   е: 'e',
//   ё: '1',
//   ж: 'j',
//   з: 'z',
//   и: 'i',
//   й: '2',
//   к: 'k',
//   л: 'l',
//   м: 'm',
//   н: 'n',
//   о: 'o',
//   п: 'p',
//   р: 'r',
//   с: 's',
//   т: 't',
//   у: 'u',
//   ф: 'f',
//   х: 'h',
//   ц: 'c',
//   ч: '3',
//   ш: '4',
//   щ: '5',
//   ъ: '6',
//   ы: '7',
//   ь: '8',
//   э: '9',
//   ю: 'q',
//   я: 'x',
// };

// create an array of file lines

export function getWords(file_path?: string) {
    if (!file_path) file_path = path.resolve("./data/ru_words.txt");
    return fs.readFileSync(file_path, "utf-8").split("\n");
}
