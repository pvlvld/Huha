import googleTranslate from "./googleTranslate";
import perevodTranslate from "./perevodTranslate";

/**
 * @param {string} text Text to translate.
 * @returns {Promise} Promise string with translated text.
 * @throws {Error} On API error / timeout.
 */
async function translate(text: string): Promise<string> | never {
    try {
        return await googleTranslate(text);
    } catch {
        return await perevodTranslate(text);
    }
}

export default translate;
