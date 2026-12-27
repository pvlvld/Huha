import { describe, expect, test } from "bun:test";
import { createDetector, type IDetectionSettings } from "../../../src/detection";

const detect = createDetector({ words: new Set(["привет", "хорошо", "что"]) });

const OFF: IDetectionSettings = {
    ru_translit: false,
    ru_vocabulary: false,
    ru_preposition: false,
    restrict_hohol: false,
    ignore_quoted: false,
    ignore_ua_letters: false,
    ignore_bel_letters: false,
    ignore_pol_letters: false,
    ignore_cze_letters: false,
    ignore_preposition_if_ua_letters: false,
    ru_threshold_type: "number",
    ru_threshold: 1,
};
const check = (message: string, settings: Partial<IDetectionSettings> = {}) =>
    detect(message, { ...OFF, ...settings });
const words = (message: string, settings: Partial<IDetectionSettings> = {}) =>
    check(message, settings).words;

describe("detect", () => {
    test("finds words with Russian letters, once each, in any letter case", () => {
        expect(check("Рыба и ЁЛКА, рыба")).toEqual({
            isRussian: true,
            words: ["рыба", "ёлка"],
            text: "рыба и ёлка, рыба",
        });
    });

    test("lists letter words, dictionary words, prepositions, hohol words, in this order", () => {
        const settings = { ru_vocabulary: true, ru_preposition: true, restrict_hohol: true };

        expect(words("хохлы с нами, привет рыба", settings)).toEqual([
            "хохлы",
            "рыба",
            "привет",
            "с",
        ]);
    });

    test("uses the words added to the dictionary after it was created", () => {
        const dictionary = new Set<string>();
        const live = createDetector({ words: dictionary });
        dictionary.add("кот");

        expect(live("кот", { ...OFF, ru_vocabulary: true }).isRussian).toBe(true);
    });

    test("counts the threshold as a number of words or as a share of the unique ones", () => {
        expect(check("рыба мыло дом кіт", { ru_threshold: 3 }).isRussian).toBe(false);
        expect(
            check("рыба мыло дом кіт", { ru_threshold_type: "percent", ru_threshold: 50 })
                .isRussian,
        ).toBe(true);
        expect(
            check("рыба мыло дом кіт", { ru_threshold_type: "percent", ru_threshold: 51 })
                .isRussian,
        ).toBe(false);
    });

    test("reads translit only while the threshold is not reached", () => {
        const settings = { ru_translit: true, ru_vocabulary: true };

        expect(words("privet", settings)).toEqual(["привет"]);
        expect(words("рыба privet", settings)).toEqual(["рыба"]);
        expect(words("рыба privet", { ...settings, ru_threshold: 2 })).toEqual(["рыба", "привет"]);
        expect(words("privet", { ru_translit: true })).toEqual([]);
        expect(words("рьıба", { ru_translit: true })).toEqual(["рыба"]);
    });

    test("sees through invisible characters and added marks, only with translit on", () => {
        const settings = { ru_translit: true, ru_vocabulary: true };

        for (const message of ["при\u00adвет", "при\u200bвет", "приве\u0336т"]) {
            expect(words(message, settings)).toEqual(["привет"]);
            expect(words(message, { ru_vocabulary: true })).toEqual([]);
        }
    });

    test("does not take ordinary words with Latin letters or digits for disguised ones", () => {
        const found = createDetector({ words: new Set(["сор", "кит", "ач", "зд"]) });
        const settings = { ...OFF, ru_translit: true, ru_vocabulary: true };

        expect(found("cop кiт а4 3d covid19", settings).words).toEqual([]);
        expect(createDetector({ words: new Set(["и"]) })("ℹ️ новини", settings).words).toEqual([]);
    });

    test("lets through a message with letters of a chosen language", () => {
        expect(words("рыба і", { ignore_ua_letters: true })).toEqual([]);
        expect(words("рыба ў", { ignore_bel_letters: true })).toEqual([]);
        expect(words("рыба ł", { ignore_pol_letters: true })).toEqual([]);
        expect(words("рыба ř", { ignore_cze_letters: true })).toEqual([]);
        expect(words("рыба і")).toEqual(["рыба"]);
    });

    test("skips quotes, nested ones too, when asked", () => {
        const settings = { ignore_quoted: true };

        expect(words('він сказав «ось «рыба» тут» і "мыло"', settings)).toEqual([]);
        expect(words('"а" рыба "б"', settings)).toEqual(["рыба"]);
    });

    test("takes no words from links and usernames", () => {
        const settings = { ru_vocabulary: true };

        expect(words("@privet_bot https://t.me/что www.хорошо.com t.me/рыба", settings)).toEqual(
            [],
        );
    });

    test("sees space-like characters as spaces", () => {
        expect(words("рыба\u3000мыло\u1160дом")).toEqual(["рыба", "мыло"]);
    });

    test("finds a preposition only where the letter is not something else", () => {
        const found = (message: string) => words(message, { ru_preposition: true });

        expect(found("кіт и пес")).toEqual(["и"]);
        for (const message of [
            "и",
            "к и т",
            "100 к грн",
            "пішов с:",
            "привіт :с",
            "(с) автор",
            "с.Боярка тут",
            "С# і с++",
        ]) {
            expect(found(message)).toEqual([]);
        }
        expect(
            words("і и так", { ru_preposition: true, ignore_preposition_if_ua_letters: true }),
        ).toEqual([]);
    });

    test("gives an empty verdict for an empty text", () => {
        expect(check("", { ru_threshold: 0 })).toEqual({ isRussian: false, words: [], text: "" });
    });
});
