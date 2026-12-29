# Хуха-Моховинка (Khukha-Mokhovynka)

A Telegram bot that keeps Ukrainian-language chats Ukrainian: [@ua_cleaner_bot](https://t.me/ua_cleaner_bot).

The name, roughly "the mossy Khukha", comes from Vasyl Koroliv-Staryi's Ukrainian tale of the same name (collection
_Nechysta syla_, 1923): a Khukha is a small, kind forest creature, and this one has fur like moss.

Running since July 2022. It began as a filter for the comment chat of Polina Maiko, a Ukrainian YouTuber
([Хочу гратися](https://www.youtube.com/@hochuhratysya/),
[Хочу гратися - Перехочеш](https://www.youtube.com/@young_and_b)), and now guards about 2,000 chats. How it got there,
from raids to false positives, is in a [series of short posts](https://pvlvld.dev/blog/first-commit).

## Why it exists

The bot was made for Ukrainian chats after Russia's full-scale invasion of Ukraine in 2022. Raids on Ukrainian
communities surged at the time: groups of accounts flooded the chats with abuse and prohibited content. Some
communities had to close, and others were blocked by Telegram because of what the raiders had posted.

It is a defensive moderation tool. The owner of a chat chooses to add it, sets its rules and can turn any filter off,
just as other communities have English-only rules. It works only in the chats it was added to.

The language filter looks at the language of a message, not at who wrote it. It does not try to determine anyone's
nationality, ethnicity or views. Many of the people it warns are Ukrainians who are still switching to their native
language and make mistakes along the way: the warnings help them learn it.

## What it does

The bot speaks Ukrainian. In a group where it is an admin with the rights to delete messages and restrict members, it:

- finds messages in Russian (text, captions, polls, checklists, rich messages, edits), replies with a warning and
  deletes them. It can also mute or ban the author (off by default);
- removes stickers and GIFs from block lists and mutes the sender for a minute (both can be changed);
- bans users listed by [Combot Anti-Spam](https://cas.chat) (CAS);
- enforces a slow mode with any delay up to a week;
- approves or declines join requests by the applicant's interface language (off by default).

Each chat has its own settings, changed through a menu right in the chat, visible only to the admin who opened it, or in a private chat with the bot: filter strictness,
exceptions, warning texts, punishments, who is exempt. Admins and forwarded messages are left alone by default.
Settings can be copied between chats. The settings menu lists supergroups only, not basic groups.

A warning template
with `%REASON_UK%` sends the found words to Google Translate (or perevod.i.ua).

Every warning about Russian ends with a link to a Telegram post about decolonization. To change or
remove it in your copy, edit `ADV_LINK` in `src/modules/moderation/moderation.texts.ts`.

## How detection works

The text is lowercased and cleaned: links, usernames and, by default, quoted text are dropped. Then words are
counted as Russian if they:

1. contain a letter Ukrainian does not have (`ы э ё ъ`);
2. are in the dictionary of about 920,000 Russian word forms (`data/ru_words.txt`);
3. optionally, are a lone Russian preposition (`и с к`), a form of "хохол", or a dictionary word typed in Latin or
   Greek letters.

The author built the dictionary: the base words come from several vocabularies, pymorphy2 generated their word forms
(December 2022), every form that also exists in Ukrainian was removed, and thousands of words have been added by hand
over the years. [Why it is every word form, not a hand-kept list](https://pvlvld.dev/blog/trie-909993-lines).

One such word is enough by default; a chat can ask for more words, or for a percentage of the message. It can also
let through any message that has Ukrainian, Belarusian, Polish or Czech letters.

**Limitation:** this is a word lookup, not language understanding. A Russian sentence made of words that are not in
the dictionary and have no telltale letters passes: «я не знаю» and «кот спит на столе» are not caught.

More on the details: [one-letter words](https://pvlvld.dev/blog/one-letter-words),
[Latin and Greek lookalikes](https://pvlvld.dev/blog/bypass-arms-race),
[English words that turned out "Russian"](https://pvlvld.dev/blog/adidas-bonaparte-druid).

## Architecture

TypeScript on [Bun](https://bun.sh), [grammY](https://grammy.dev), PostgreSQL through Prisma, Redis for slow mode.
Long polling, one process.

An update goes through the middleware in this order (`src/app.ts`). Order is behavior: most group handlers do not
pass a message on, so commands come first.

```mermaid
flowchart TD
    A[skip old messages] --> B[settings questions] --> C[skip linked channel posts]
    C --> D[chat settings and menus] --> E[warning buttons, context fixes]
    E --> F["commands: settings, owner, extras, moderation"]
    F --> G[bot and admin membership] --> H[join requests] --> I[group message checks]
```

- `src/modules/` holds the features. Each is imported only through its `index.ts`; a test checks `src` for import
  cycles and for the module order.
- `src/detection/` takes a text and settings and returns a verdict. It knows nothing about Telegram.
- `src/core/` and `src/infra/` hold shared helpers and the Telegram, Postgres and Redis clients.

There is no DI container. A module is a factory function that returns grammY middleware and takes what differs as
plain arguments; `createApp` wires them in a few lines, which also shows the order. Config and the database clients
are ordinary imports; tests swap the libraries under them for fakes.

## Performance

The bot's own processing time, with Telegram and the database faked, so network time is not included. Before and
after the 2026 refactor, in microseconds (median of 3 runs, Ryzen 7 5700X, Bun 1.5.0; baseline in `bench/`):

| Scenario                               | p50 before | p50 now | p99 before | p99 now |
| -------------------------------------- | ---------: | ------: | ---------: | ------: |
| Detection, default settings            |        9.6 |     8.4 |       42.3 |    36.7 |
| Detection, all filters                 |       18.4 |    16.3 |       95.9 |    92.8 |
| Member's Ukrainian message             |       54.4 |    34.0 |       84.0 |    50.8 |
| Russian message, until the delete call |      113.5 |    78.0 |      185.2 |   121.4 |
| Russian message, fully handled         |      128.1 |    90.0 |      205.8 |   141.3 |
| Ukrainian message, chat with 50 admins |       78.9 |    35.2 |      120.6 |    52.3 |
| Russian until delete, 50 admins        |      136.5 |    80.6 |      206.2 |   122.8 |

Older decisions, measured again: [the Trie lost to a Set](https://pvlvld.dev/blog/trie-vs-set-benchmark). That post
describes the Node.js version, before the move to Bun.

## Quick start

You need Bun 1.5 or newer, PostgreSQL, Redis, and a bot token from [@BotFather](https://t.me/BotFather).
Make the bot an admin in your group, otherwise it cannot moderate.

```sh
bun install
cp .env.example .env              # set BOT_TOKEN, DATABASE_URL and DADDY (your user id)
bun run prisma generate
bun run prisma migrate deploy
bun --env-file=.env src/main.ts   # or `bun run dev` to restart on changes
```

Redis is expected on `localhost:6379`, or on the socket `/run/redis/redis.sock` when `NODE_ENV=production`.
Set `REDIS_URL` for a server elsewhere. Database 1 is used, unless the URL names another.

**Docker** (the bot only; Postgres and Redis run on the host, which the container shares the network with):

```sh
docker compose build
docker compose run --rm bot bunx --bun prisma migrate deploy
bun run docker:start              # docker:logs, docker:stop
```

Without `REDIS_URL` in `.env`, compose uses Redis on `localhost:6379`. The host network needs Linux. The container runs
as user 1000, which must be able to write to `data/`: `!t` and `!rs` save there.

**pm2** (installed globally): after the install, generate and migrate steps, `bun run start`. This sets
`NODE_ENV=production`, so without `REDIS_URL` Redis must listen on the socket.

## Commands

| Who         | Command                      | What it does                                                         |
| ----------- | ---------------------------- | -------------------------------------------------------------------- |
| anyone      | `/settings`, `/start`        | Settings menu; in a group, only the admin who asked sees it          |
| anyone      | `/uatg`                      | Link that switches Telegram's interface to Ukrainian                 |
| anyone      | `!мова`                      | Interface language of the replied user, or your own                  |
| anyone      | `,kz`, `cerf` (reply)        | Retypes a message written with the English keyboard layout           |
| chat admins | `/ru_remove`                 | Turns removal of Russian messages on or off                          |
| chat admins | buttons under a warning      | Delete the message (if removal is off) or ban the author             |
| chat owner  | `!ban`, `!unban`             | By id or by reply                                                    |
| chat owner  | `!wipe`                      | Bans by id or by reply and deletes everything the person wrote       |
| chat owner  | `!del` (reply)               | Deletes the message                                                  |
| chat owner  | `!toggle <setting>`          | Switches one on/off setting of this chat, e.g. `!toggle ru_translit` |
| bot owner   | `!t a <word>`, `!t r <word>` | Adds a word to the Russian dictionary or removes it                  |
| bot owner   | `!rs <sticker pack>`         | Blocks a sticker pack                                                |
| bot owner   | `!echo <text>`               | The bot says it                                                      |
| bot owner   | `!id`, `!clean_groups`       | Ids for debugging; forgets the chats the bot is no longer in         |

Everything but `/settings` and `/start` works in groups; `,kz`, `cerf`, `!id` and `!rs` work in private too. Chat admins need
the rights to delete messages and ban members to use the menus, the buttons and `/ru_remove`. A chat owner who writes anonymously is not
recognized as the owner.

### What the bot owner can do in your chat

The person who runs the bot (`DADDY` in `.env`) can use the chat owner's commands in **every** chat the bot is in, without
being its admin, and can change the settings of any chat with `!toggle <chat id> <setting>`. The author is a member of many
chats with this bot and uses this to help during raids and the like. If you do not want that, run your own copy.

### Privacy

The bot does not log or store what people write. The database holds only chats, their settings and their admins; Redis
holds user ids for slow mode until they expire. User ids are looked up at Combot Anti-Spam when the CAS check is on, and
the found words go to a translation service only with `%REASON_UK%`.

## Development

```sh
bun run test           # unit and whole-bot tests with fake Telegram, database and Redis
bun run typecheck
bun run lint
bun run format:check   # `bun run format` fixes
bun run bench          # --json <file>, then: bun bench/compare.ts bench/baseline.json <file>

# integration tests against throwaway Postgres and Redis containers
docker compose -f tests/docker-compose.yml up -d --wait
bun run test:integration
```

See [tests/README.md](tests/README.md) before writing a test.

## Author

[Vlad Pavlenko](https://pvlvld.dev). I also develop [Sunflower (Соняшник)](https://sunstats.app), a feature-rich
statistics bot for Telegram chats with no paywalls or message limits. More of my work:
[projects](https://pvlvld.dev/projects).

## License

The code is [MIT](LICENSE). The word list, `data/ru_words.txt`, is offered under
[CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/), because pymorphy2 generates word forms with the
[OpenCorpora](https://opencorpora.org) dictionary it ships with. Credit: OpenCorpora and
[pymorphy2](https://github.com/pymorphy2/pymorphy2). See [data/README.md](data/README.md).
