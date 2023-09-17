const UK_LETTERS = ['і', 'ї', 'є', 'ґ'];
const RU_LETTERS = ['ы', 'э', 'ё', 'ъ'];
const POL_LETTERS = ['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż'];
const CZE_LETTERS = [
  'á',
  'č',
  'ď',
  'é',
  'ě',
  'í',
  'ň',
  'ó',
  'ř',
  'š',
  'ť',
  'ú',
  'ů',
  'ý',
  'ž',
];
const BEL_LETTERS = ['ў'];

const LANG_LETTERS = {
  UK_LETTERS,
  RU_LETTERS,
  POL_LETTERS,
  CZE_LETTERS,
  BEL_LETTERS,
} as const;

export default LANG_LETTERS;
