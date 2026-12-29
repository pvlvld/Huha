# Tests

The suite pins what the bot does today, as seen from outside: Telegram API calls, database and Redis state,
return values. It is the safety net for refactoring, so a test that breaks on a pure refactor is a bad test.

## Running

You need [Bun](https://bun.sh) on your `PATH` and installed dependencies (`bun install && bun run prisma generate`).

| Command                    | What it does                                                              |
| -------------------------- | ------------------------------------------------------------------------- |
| `bun run test`             | Everything that needs no services. Integration tests are shown as skipped |
| `bun run test:integration` | `tests/integration` against local Postgres and Redis                      |
| `bun run test:coverage`    | `bun run test` with a coverage table                                      |
| `bun run typecheck`        | Type-checks tests together with `src`                                     |
| `bun run bench`            | Speed of the text check and of reactions to updates, see `bench/`         |

One file: `bun test --isolate tests/bot/toggleSetting.test.ts`. **Always pass `--isolate`** (or `--parallel`, which
implies it): the bot is a singleton, and bunfig.toml has no option for this. Without the flag every test fails with a hint.

Before and after a change that could affect speed, on the same idle machine:
`bun run bench --json after.json && bun bench/compare.ts bench/baseline.json after.json`.
Between identical runs expect about 2 % noise in p50 (7 % for detection), 10 % in p99 and throughput, and
now and then a much larger p99 outlier. `bench/baseline.json` is the median of three runs.

Services for the integration tests:

```sh
docker compose -f tests/docker-compose.yml up -d --wait
bun run test:integration
docker compose -f tests/docker-compose.yml down
```

`TEST_DATABASE_URL` and `TEST_REDIS_URL` override the addresses. The setup refuses hosts that are not local, databases
without `test` in the name, and Redis on port 6379.

## Layout

| Folder         | For                                                 | Prisma, Redis                               |
| -------------- | --------------------------------------------------- | ------------------------------------------- |
| `unit/`        | Pure functions                                      | In-memory fakes                             |
| `bot/`         | Updates sent through the real bot from `src/app.ts` | In-memory fakes                             |
| `integration/` | Repositories, SQL, Redis commands                   | Real, with a Postgres schema for every file |
| `support/`     | The harness                                         |                                             |

The folder decides the layer: a file under `tests/integration/` gets the real clients, any other file gets the fakes.

Telegram is faked at the HTTP level (`support/telegram.ts`). grammY, its plugins and auto-retry are the real code.
Fakes are strict. An unexpected network call, Prisma query, Redis command or Telegram method fails the test, even when
the source swallows the error. Extend the fake in that case.

## Writing a bot test

```ts
import { expect, test } from "bun:test";
import { botOwner, createGroup, sendMessage, storedSettings, telegram } from "../support/bot";

test("the bot owner turns a setting on, and it is saved", async () => {
    const group = await createGroup({ settings: { ru_threshold: 3 } });

    await sendMessage({ chat: group, from: botOwner, text: `!toggle ${group.id} ru_translit` });

    expect(telegram.payloads("sendMessage")).toEqual([
        { chat_id: group.id, text: "Toggled ru_translit to true" },
    ]);
    expect(await storedSettings(group)).toMatchObject({ ru_translit: true });
});
```

- `createGroup({ settings })` stores the group and its admins in the database, like a chat the bot already works in.
  Without `settings` the bot sees the chat for the first time and also makes its "new chat" requests.
- `admins: [administrator(user, { can_delete_messages: false })]` sets rights, `botRights: false` demotes the bot.
- `botOwner` is the user whose id is `DADDY`.
- The fake Telegram refuses broken Markdown and HTML and over-long texts, as Telegram would (`support/formatting.ts`).
  A recorded call is not a delivered message: `telegram.lastBotMessage` shows what arrived.
- `collectLog` and `collectReports` from `support/logs` read what was logged.
- Name the behavior in the test title. Do not check internal calls, and avoid the exact order of unrelated API calls.

Menus and conversations (see `bot/slowModeMenu.test.ts`):

```ts
import { expect, test } from "bun:test";
import {
    buttons,
    clickButton,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    telegram,
} from "../support/bot";

test("the owner opens the settings of a chat", async () => {
    const owner = createUser();
    await createGroup({ title: "Book club", owner, settings: { gif: false } });

    await sendMessage({ chat: privateChat(owner), from: owner, text: "/settings" });
    const menu = telegram.lastBotMessage(owner.id);
    await clickButton(menu, "Book club", owner); // the label or its start, without the ✓

    expect(buttons(menu).flat()).toContain("‹ Чати"); // always the current state, after edits
});
```

Any other content or update, API errors, HTTP services and time:

```ts
import { expect, jest, test } from "bun:test";
import {
    BOT_USER,
    createGroup,
    createUser,
    sendMessage,
    sendUpdate,
    settle,
    telegram,
} from "../support/bot";
import { stubHttp } from "../support/network";

test("other kinds of input", async () => {
    const user = createUser({ first_name: "Taras" });
    const group = await createGroup({ settings: { gif: false } });
    stubHttp("https://api.cas.chat/", () => Response.json({ ok: false }));

    // Stickers, forwards, replies, entities, old dates: pass the Message fields.
    await sendMessage({
        chat: group,
        from: user,
        caption: "Добрий день",
        date: Math.floor(Date.now() / 1000) - 5,
    });
    // Everything that is not a message.
    const request = {
        chat: group,
        from: user,
        user_chat_id: user.id,
        date: Math.floor(Date.now() / 1000),
    };
    await sendUpdate({ chat_join_request: request });

    telegram.fail("deleteMessage", {
        code: 400,
        description: "Bad Request: message can't be deleted",
    });
    telegram.fail("sendMessage", "network", 2); // the next two calls do not reach Telegram
});

test("the bot checks its rights ten seconds after it joins a chat", async () => {
    jest.useFakeTimers(); // before the update that starts the timer; real timers return after the test
    const owner = createUser();
    const group = await createGroup({ owner, botRights: false });
    await sendMessage({ chat: group, from: owner, new_chat_members: [BOT_USER] });
    telegram.clearCalls();

    jest.advanceTimersByTime(10_000);
    await settle();

    expect(telegram.payloads("sendMessage")[0].text).toContain("права адміністратора");
});
```

`setSystemTime(date)` from `bun:test` moves only the clock. For timers use `jest.useFakeTimers()`.

Direct access to the fakes, for `unit/` and `bot/`: `db` and `breakDatabase()` from `support/fakePrisma`,
`redisStore` from `support/fakeRedis`.

## Writing an integration test

```ts
import { expect, test } from "bun:test";
import { createGroup, storedSettings } from "../support/bot"; // first, see "Import order"
import { describeIntegration, eventually } from "../support/integration";
import * as dbGroup from "../../src/modules/chats/chats.repository";

describeIntegration("groups in Postgres", () => {
    test("a removed group is gone", async () => {
        const group = await createGroup({ settings: { gif: false } });
        await dbGroup.remove(BigInt(group.id));
        await eventually(async () => expect(await storedSettings(group)).toBeUndefined());
    });
});
```

Use `describeIntegration` once per file. The Postgres schema is private to the file, but its tests share it, so do not
assume empty tables. All files share one Redis: use only keys that contain ids from `createGroup` and `createUser`
(they are random per file), and never flush it.

## Suspicious behavior

Never change `src` to make a test pass. Pin what happens now and say why it looks wrong:

```ts
// BUG?: the command checks admin rights in the chat where it is sent, not in the target chat.
```

`grep -rn "BUG?" tests` lists them all.

## Traps

- **Module boundaries.** Import a module through its `index.ts`; a file inside it only to test that unit on its own.
  `unit/core/imports.test.ts` checks `src` for cycles and for the order of the modules. Importing `chats` alone does
  not connect the chat settings it needs to save admin lists: import `chat-settings` or `../support/bot` too.
- **Caches live as long as the file.** Settings, admins, linked channels, bot rights and CAS results are cached in memory by
  chat or user id. Create new chats and users in every test, never in `beforeAll` or with a fixed id. Changing the database or
  the member list after the bot has seen the chat may have no effect.
- **The fake database and Redis are emptied after every test.** Data created in `beforeAll` is lost.
- **Fire-and-forget handlers.** Many handlers are not awaited. `sendMessage`, `clickButton` and `sendUpdate` already wait
  until the bot is quiet. Call `settle()` yourself after advancing timers. `settle()` does not wait for timers, nor for real
  Postgres: use `eventually()` in integration tests, also before a test ends if it leaves writes behind.
- **Errors.** `sendUpdate` rejects when a handler throws. A rejected promise nobody handles also fails the test:
  the source has a few calls without `.catch`.
- **CAS.** `cas_check` is on by default, so a message from a non-admin asks api.cas.chat. Set `cas_check: false` or stub it.
  Stubs last for one test.
- **Empty settings.** `settings: {}` counts as "no settings" in the source, so the bot looks the chat up again and rewrites
  the row. Pass at least one setting.
- **Stored settings leave out defaults,** except arrays such as `reply_msg`, which are always written. Prefer
  `toMatchObject` over `toEqual`.
- **Old messages.** Messages older than 60 seconds are ignored, so do not hardcode `date`.
- **Fake timers and caches.** Both `lru-cache` and `TtlCache` entries expire when the fake clock moves.
- **The fake Telegram is simple.** `banChatMember` and similar calls are recorded but do not change the member list
  (`telegram.removeMember` does). Text keeps its Markdown or HTML markup.
- **The fake Prisma runs each query atomically.** Races between queries can only be seen in the integration layer.
