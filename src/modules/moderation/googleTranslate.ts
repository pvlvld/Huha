import { translate } from "@vitalets/google-translate-api";

/**
 * https://translate.google.com/
 * @param {string} text Text to translate.
 * @returns {Promise} Promise string with translated text.
 * @throws {Error} On API error / timeout.
 */
async function googleTranslate(text: string) {
    return (await translate(text, { from: "ru", to: "uk" }))?.text;
}

export default googleTranslate;
