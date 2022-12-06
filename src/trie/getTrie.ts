import * as fs from 'fs';
// import readline from 'readline';
import path from 'path';
console.time('Trie generated');

// generate the trie to quickly check for identical words
export function getTrie(words: string[]) {
  //@ts-ignore
  let trie = new Trie();
  // words = getWords(path.resolve(__dirname, 'output.txt'));
  words = ['a', 'aaa'];

  for (let word of words) {
    trie.insert(replace(word));
  }

  return trie;
}

function replace(word: string) {
  for (const [key, value] of Object.entries(abc_num_map)) {
    word = word.replace(key, value || key);
  }
  return word;
}

const abc_num_map = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: '1',
  ж: 'j',
  з: 'z',
  и: 'i',
  й: '2',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'h',
  ц: 'c',
  ч: '3',
  ш: '4',
  щ: '5',
  ъ: '6',
  ы: '7',
  ь: '8',
  э: '9',
  ю: 'q',
  я: 'x',
};
// create an array of file lines
export function getWords(input_file?: string) {
  let words: string[] = [''];
  input_file = path.resolve(__dirname, 'ru_words.txt');
  let data: string[] = fs.readFileSync(input_file, 'utf-8').split('\n');

  for (let i = 0; i < data.length; i++) {
    words.push(data[i]);
  }

  return words;
}

console.timeEnd('Trie generated');
