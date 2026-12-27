/** Run it with `bun run bench`, which starts this file under `bun test` to get the fakes of tests/support. */
import { expect, test } from "bun:test";
import { cpus } from "node:os";
import type { Message, User } from "@grammyjs/types";
import {
    bot,
    botOwner,
    createGroup,
    createMessage,
    createUser,
    detectionTimes,
    settle,
    stubHttp,
    telegram,
} from "./app";
import { generateMessages } from "./messages";

const MESSAGES = 2000;
const DETECTION_PASSES = 10;
const WARMUP = 2000;
const SAMPLES = 10_000;

const CLEAN = "Доброго ранку всім, хто сьогодні йде дивитися нову серію?";
const RUSSIAN = "Всем привет, кто-нибудь знает где посмотреть новую серию?";

const metrics: Record<string, number> = {};
const rows: string[][] = [];
const calls: { method: string; at: number }[] = [];

function percentiles(name: string, values: number[]): string[] {
    values.sort((a, b) => a - b);
    return [50, 99].map((p) => {
        const value = values[Math.min(values.length - 1, Math.floor((p / 100) * values.length))];
        if (value === undefined) return "-";
        metrics[`${name}.p${p}_us`] = Math.round(value * 10) / 10;
        return value.toFixed(1);
    });
}

async function deliver(update: object) {
    await bot.handleUpdate(update as Parameters<typeof bot.handleUpdate>[0]);
}

let updateId = 0;

/** A fresh message every time: the bot changes the objects it gets, and ignores old ones. */
function update(chat: Message["chat"], from: User, content: Partial<Message>) {
    return { update_id: ++updateId, message: createMessage({ chat, from, ...content }) };
}

async function benchDetection(profile: string, settings: object, texts: string[]) {
    const chat = await createGroup({ settings: { reply_remove: false, ...settings } });
    const from = createUser();
    const times: number[] = [];
    for (let pass = 0; pass <= DETECTION_PASSES; pass++) {
        for (const text of texts) {
            await deliver(update(chat, from, { text }));
            await settle();
            telegram.clearCalls();
        }
        const measured = detectionTimes.splice(0);
        // A message that never reaches the check would make the numbers meaningless.
        expect(measured.length).toBe(texts.length);
        if (pass > 0) times.push(...measured);
    }
    const perSecond = Math.round((times.length / times.reduce((a, b) => a + b, 0)) * 1e6);
    metrics[`detection.${profile}.msgs_per_s`] = perSecond;
    rows.push([
        `detection, ${profile}`,
        ...percentiles(`detection.${profile}`, times),
        `${perSecond} msg/s`,
    ]);
}

interface IScenario {
    name: string;
    chat: Message["chat"];
    from: User;
    content: Partial<Message>;
    /** API methods every run must call, so that a broken bot cannot look fast. */
    expected: string[];
}

async function benchScenario({ name, chat, from, content, expected }: IScenario) {
    const first: number[] = [];
    const deletion: number[] = [];
    const handled: number[] = [];
    Bun.gc(true);
    for (let i = -WARMUP; i < SAMPLES; i++) {
        const next = update(chat, from, content);
        calls.length = 0;
        const start = Bun.nanoseconds();
        await deliver(next);
        const end = Bun.nanoseconds();
        await settle();
        telegram.clearCalls();
        detectionTimes.length = 0;
        // Warm-up also loads the chat into the caches, with calls of its own.
        if (i < 0) continue;

        const methods = calls.map((call) => call.method);
        const missing = expected.filter((method) => !methods.includes(method));
        if (missing.length || (!expected.length && methods.length)) {
            throw new Error(`${name}: expected [${expected}], the bot called [${methods}]`);
        }
        handled.push((end - start) / 1000);
        if (calls[0]) first.push((calls[0].at - start) / 1000);
        const removed = calls.find((call) => call.method === "deleteMessage");
        if (removed) deletion.push((removed.at - start) / 1000);
    }
    rows.push([
        name,
        ...percentiles(`e2e.${name}.first_call`, first),
        ...percentiles(`e2e.${name}.delete`, deletion),
        ...percentiles(`e2e.${name}.handled`, handled),
    ]);
}

function table(header: string[]) {
    const all = [header, ...rows.splice(0)];
    const widths = header.map((_, i) => Math.max(...all.map((row) => row[i].length)));
    const lines = all.map((row) =>
        row.map((cell, i) => (i ? cell.padStart(widths[i]) : cell.padEnd(widths[i]))).join("  "),
    );
    process.stdout.write(`\n${lines.join("\n")}\n`);
}

test("benchmark", async () => {
    // The bot logs every removal; printing thousands of them would be most of the time measured.
    console.log = console.debug = () => {};
    stubHttp("https://api.cas.chat/", () => Response.json({ ok: false }));
    // Installed last, so it runs first: the moment the bot asks for a call, before any plugin.
    bot.api.config.use((prev, method, payload, signal) => {
        calls.push({ method, at: Bun.nanoseconds() });
        return prev(method, payload, signal);
    });

    const texts = generateMessages(MESSAGES);
    await benchDetection("default", {}, texts);
    await benchDetection(
        "all_filters",
        { ru_translit: true, ru_preposition: true, restrict_hohol: true },
        texts,
    );
    table(["detection (µs)", "p50", "p99", "throughput"]);

    const member = createUser();
    const admin = createUser();
    const chat = await createGroup({ admins: [admin], settings: { reply_remove: false } });
    const admins = Array.from({ length: 50 }, () => createUser());
    const bigChat = await createGroup({ admins, settings: { reply_remove: false } });
    const sticker = (set_name: string) => ({
        sticker: {
            file_id: "s",
            file_unique_id: "s",
            type: "regular" as const,
            width: 512,
            height: 512,
            is_animated: false,
            is_video: false,
            set_name,
        },
    });
    const removal = ["sendMessage", "deleteMessage"];
    const scenarios: IScenario[] = [
        { name: "member_clean", chat, from: member, content: { text: CLEAN }, expected: [] },
        {
            name: "member_russian",
            chat,
            from: member,
            content: { text: RUSSIAN },
            expected: removal,
        },
        { name: "admin_russian", chat, from: admin, content: { text: RUSSIAN }, expected: [] },
        {
            name: "member_sticker",
            chat,
            from: member,
            content: sticker("kittens"),
            expected: [],
        },
        {
            name: "member_banned_sticker",
            chat,
            from: member,
            content: sticker("cruuuuushhh"),
            expected: ["deleteMessage"],
        },
        {
            name: "owner_command",
            chat,
            from: botOwner,
            content: { text: "!echo hi" },
            expected: ["sendMessage"],
        },
        {
            name: "admins50_member_clean",
            chat: bigChat,
            from: member,
            content: { text: CLEAN },
            expected: [],
        },
        {
            name: "admins50_member_russian",
            chat: bigChat,
            from: member,
            content: { text: RUSSIAN },
            expected: removal,
        },
        {
            name: "admins50_admin_russian",
            chat: bigChat,
            from: admins[49],
            content: { text: RUSSIAN },
            expected: [],
        },
    ];
    for (const scenario of scenarios) await benchScenario(scenario);
    table(["end to end (µs)", "1st call p50", "p99", "delete p50", "p99", "handled p50", "p99"]);

    if (process.env.BENCH_JSON) {
        const meta = {
            bun: `${Bun.version}+${Bun.revision.slice(0, 9)}`,
            date: new Date().toISOString().slice(0, 10),
            cpu: cpus()[0].model,
        };
        await Bun.write(process.env.BENCH_JSON, `${JSON.stringify({ meta, metrics }, null, 4)}\n`);
    }
}, 600_000);
