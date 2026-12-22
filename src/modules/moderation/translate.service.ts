import { translate as googleTranslate } from "@vitalets/google-translate-api";

const TRANSLATED_TEXT = /(?<=translated_text\]">\n?).*(?=<\/textarea>)/;

/** https://perevod.i.ua/russko-ukrainskiy/ */
async function perevodTranslate(text: string): Promise<string> {
    const res = await fetch("https://perevod.i.ua/russko-ukrainskiy/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
    });
    const translated = TRANSLATED_TEXT.exec(await res.text())?.at(0);
    if (translated && translated.length > 1) return translated;
    throw new Error("Translated text not found.");
}

/** Russian to Ukrainian: Google, then perevod.i.ua. Throws when both fail. */
export default async function translate(text: string): Promise<string> {
    try {
        return (await googleTranslate(text, { from: "ru", to: "uk" }))?.text;
    } catch {
        return await perevodTranslate(text);
    }
}
