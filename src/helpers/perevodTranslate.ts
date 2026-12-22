const translatedTextRegExp = RegExp(/(?<=translated_text\]">\n?).*(?=<\/textarea>)/);

/**
 * https://perevod.i.ua/russko-ukrainskiy/
 * @param {string} text Text to translate.
 * @returns {Promise} Promise string with translated text.
 * @throws {Error} On API error / timeout.
 */
async function perevodTranslate(text: string): Promise<string> | never {
    return await fetch("https://perevod.i.ua/russko-ukrainskiy/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: `{"text":"${text}"}`,
    }).then((res) => {
        return res.text().then((data) => {
            const translated = translatedTextRegExp.exec(data)?.at(0);

            if (translated && translated.length > 1) return translated;

            throw new Error("Translated text not found.");
        });
    });
}

export default perevodTranslate;
