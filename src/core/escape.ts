const Escape = {
    html: escapeHTML,
};

const HTML_ENTITIES = Object.freeze({
    "<": "&lt;",
    ">": "&gt;",
    "&": "&amp;",
    '"': "&quot;",
}) as Record<string, string>;
function escapeHTML(text: string) {
    return text.replace(/[<>&"]/g, (char) => HTML_ENTITIES[char]);
}

export default Escape;
