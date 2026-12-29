# Data

- `ru_words.txt`: Russian word forms, one per line. No comments: every line is read as a word.
- `blocked_gifs.txt` and `blocked_sticker_sets.txt`: block lists.

The bot edits these files itself: `!t` adds and removes words, `!rs` adds sticker sets.

## ru_words.txt

This list is for detecting the language of a text, so that communities can enforce their own language rules. It is
not a list of offensive words and says nothing about the people who use them. It was made to protect Ukrainian chats
from the raids that followed Russia's full-scale invasion in 2022.

The base words come from several vocabularies. pymorphy2 generated their word forms (December 2022), every form that
also exists in Ukrainian was removed, and the author has added thousands of words by hand over the years.

pymorphy2 generates word forms with the OpenCorpora dictionary it ships with, so the list is offered under
[Creative Commons Attribution-ShareAlike 3.0](https://creativecommons.org/licenses/by-sa/3.0/). The code of the
repository is under the MIT license.

Credit: [OpenCorpora](https://opencorpora.org) and [pymorphy2](https://github.com/pymorphy2/pymorphy2).
