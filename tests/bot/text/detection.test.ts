import { describe, expect, test } from "bun:test";
import { caughtWords } from "./helpers";

describe("letters and dictionary", () => {
    test.each([
        ["a word with a letter only Russian has", "це мыло", ["мыло"]],
        ["each of the letters ы, э, ё, ъ", "аыа аэа аёа аъа", ["аыа", "аэа", "аёа", "аъа"]],
        ["a dictionary word without such letters", "добре сегодня", ["сегодня"]],
        ["upper case text", "СЕГОДНЯ ДОБРЕ", ["сегодня"]],
        [
            "words next to punctuation or on another line",
            "добре,сегодня!\nспасибо",
            ["сегодня", "спасибо"],
        ],
        ["a dictionary word with a hyphen, as a whole", "це какой-то жарт", ["какой-то"]],
        [
            "a word split by an apostrophe or a backtick",
            "сего'дня спа`сибо",
            ["сегодня", "спасибо"],
        ],
        ["a repeated word, reported once", "сегодня Сегодня сегодня", ["сегодня"]],
    ])("catches %s", async (_, text, words) => {
        expect(await caughtWords(text)).toEqual(words);
    });

    test.each([
        ["Ukrainian", "Добрий вечір, як справи? П'ять хвилин, з'їзд, пам'ять"],
        ["English", "Hello, how are you today?"],
        ["a word that only starts like a Russian one", "сегодняхата"],
        ["emoji, digits and punctuation", "👍 100 ... !!!"],
    ])("leaves %s alone", async (_, text) => {
        expect(await caughtWords(text)).toEqual([]);
    });

    test("with the dictionary off, only Russian letters count", async () => {
        expect(await caughtWords("сегодня мыло", { ru_vocabulary: false })).toEqual(["мыло"]);
        expect(await caughtWords("сегодня спасибо", { ru_vocabulary: false })).toEqual([]);
    });

    test("with the letters mode off, nothing is checked, not even against the dictionary", async () => {
        expect(
            await caughtWords("сегодня мыло", { ru_letters: false, ru_vocabulary: true }),
        ).toEqual([]);
    });
});

describe("disguised words (ru_translit)", () => {
    test.each([
        ["Latin letters", "segodnya vsegda rabotaet", ["сегодня", "всегда", "работает"]],
        ["a Latin letter inside a Cyrillic word", "сeгодня", ["сегодня"]],
        ["Greek letters inside a Cyrillic word", "ρабοτает", ["работает"]],
        ["ы typed as a soft sign and a dotless i", "мьıло", ["мыло"]],
    ])("catches %s only when the setting is on", async (_, text, words) => {
        expect(await caughtWords(text, { ru_translit: true })).toEqual(words);
        expect(await caughtWords(text, { ru_translit: false })).toEqual([]);
    });

    test("does not take ordinary English for Russian", async () => {
        const text =
            "Hello my friend, how are you? This game is super, please send the link to the chat";
        expect(await caughtWords(text, { ru_translit: true })).toEqual([]);
    });

    test("needs the dictionary", async () => {
        expect(await caughtWords("segodnya", { ru_translit: true, ru_vocabulary: false })).toEqual(
            [],
        );
    });

    test("adds disguised words when the plain ones are below the threshold", async () => {
        const settings = { ru_translit: true, ru_threshold: 2 };
        expect(await caughtWords("сегодня rabotaet", settings)).toEqual(["сегодня", "работает"]);
        expect(await caughtWords("сегодня segodnya", settings)).toEqual([]); // the same word twice is one word
    });
});

describe("one-letter prepositions (ru_preposition)", () => {
    const on = { ru_preposition: true };

    test.each(["и", "с", "к"])(
        "catches a standalone «%s» only when the setting is on",
        async (letter) => {
            expect(await caughtWords(`йдемо ${letter} дому`, on)).toEqual([letter]);
            expect(await caughtWords(`йдемо ${letter} дому`)).toEqual([]);
        },
    );

    test("ignores other one-letter words", async () => {
        expect(await caughtWords("він і вона у хаті а кіт з мишею", on)).toEqual([]);
    });

    test("ignores a word spelled letter by letter", async () => {
        expect(await caughtWords("слово п р и к л а д тут", on)).toEqual([]);
    });

    test("ignores к and с after a number: thousands and seconds", async () => {
        expect(await caughtWords("коштує 10 к гривень", on)).toEqual([]);
        expect(await caughtWords("зачекай 15 с будь ласка", on)).toEqual([]);
        expect(await caughtWords("взяв 10 и пішов", on)).toEqual(["и"]);
    });

    test.each([
        ["a smile typed with с", "привіт с: друже"],
        ["a smile with the eyes on the left", "привіт :с друже"],
        ["a copyright sign", "фото (с) газета"],
        ["a village abbreviation", "їдемо в с.Боярка завтра"],
    ])("ignores %s", async (_, text) => {
        expect(await caughtWords(text, on)).toEqual([]);
    });

    test.each(["Іванків", "Єрки", "Їжаківка", "Ґданськ"])(
        "ignores the abbreviation before «%s»",
        async (village) => {
            expect(await caughtWords(`їдемо в район с.${village} завтра`, on)).toEqual([]);
        },
    );

    test("keeps a word ending in «с» whole before a colon or a bracket", async () => {
        expect(await caughtWords("сейчас) добре", on)).toEqual(["сейчас"]);
        expect(await caughtWords("сейчас: добре", on)).toEqual(["сейчас"]);
        expect(await caughtWords("сейчас:) добре", on)).toEqual(["сейчас"]);
    });

    test.each([":с", "с:", "с)", ":С"])("still ignores the smile «%s»", async (smile) => {
        expect(await caughtWords(`добрий день ${smile}`, on)).toEqual([]);
        expect(await caughtWords(`добрий день${smile === ":с" ? smile : ` ${smile}`}`, on)).toEqual(
            [],
        );
    });

    test("the first word has no neighbour before it", async () => {
        expect(await caughtWords("с дому йдемо", on)).toEqual(["с"]);
        expect(await caughtWords("с дому йде я", on)).toEqual(["с"]); // one-letter last word
        expect(await caughtWords("к дому номер 15", on)).toEqual(["к"]); // number as the last word
    });

    test("ignores a letter that is the whole message", async () => {
        expect(await caughtWords("и", on)).toEqual([]);
    });

    test("can be waived for messages with Ukrainian letters", async () => {
        const waived = { ...on, ignore_preposition_if_ua_letters: true };
        expect(await caughtWords("він йде с дому", on)).toEqual(["с"]);
        expect(await caughtWords("він йде с дому", waived)).toEqual([]);
        expect(await caughtWords("йдемо с дому", waived)).toEqual(["с"]); // no і, ї, є or ґ here
    });
});

describe("restricted slurs (restrict_hohol)", () => {
    test("catches words starting with a slur only when the setting is on", async () => {
        const text = "хохли та хохол і хахли";
        expect(await caughtWords(text, { restrict_hohol: true })).toEqual([
            "хохли",
            "хохол",
            "хахли",
        ]);
        expect(await caughtWords(text)).toEqual([]);
    });

    test("ignores a slur in the middle of a word", async () => {
        expect(await caughtWords("нехохол", { restrict_hohol: true })).toEqual([]);
    });
});
