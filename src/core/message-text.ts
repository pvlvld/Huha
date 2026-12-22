import type { Message, RichBlock, RichBlockCaption, RichText } from "@grammyjs/types";

/**
 * Everything the sender of a message wrote: text or caption, or the content of a poll, checklist or rich message.
 * Someone else's words (`quote`, `external_reply`, the replied message) are not included.
 */
export function getMessageText(message: Message | undefined): string | undefined {
    if (!message) return undefined;
    const plain = message.text ?? message.caption;
    if (plain !== undefined) return plain;

    const { poll, checklist, rich_message } = message;
    if (!poll && !checklist && !rich_message) return undefined;

    const pieces: (string | undefined)[] = [];
    if (poll) {
        pieces.push(poll.question, poll.description);
        for (const option of poll.options) pieces.push(option.text);
        pieces.push(poll.explanation);
    }
    if (checklist) {
        pieces.push(checklist.title);
        for (const task of checklist.tasks) pieces.push(task.text);
    }
    if (rich_message) addBlocks(pieces, rich_message.blocks);

    return pieces.filter(Boolean).join("\n") || undefined;
}

/** The runs of one rich text are parts of the same line, so a word may be split between them. */
function flatten(text: RichText | undefined): string {
    if (text === undefined) return "";
    if (typeof text === "string") return text;
    if (Array.isArray(text)) return text.map(flatten).join("");
    if ("text" in text) return flatten(text.text);
    if ("button" in text) return flatten(text.button.text);
    if ("alternative_text" in text) return text.alternative_text;
    if ("expression" in text) return text.expression;
    return "";
}

function addBlocks(pieces: (string | undefined)[], blocks: RichBlock[]) {
    for (const block of blocks) {
        if ("text" in block) pieces.push(flatten(block.text));
        if ("expression" in block) pieces.push(block.expression);
        if ("summary" in block) pieces.push(flatten(block.summary));
        if ("blocks" in block) addBlocks(pieces, block.blocks);
        if ("items" in block) for (const item of block.items) addBlocks(pieces, item.blocks);
        if ("cells" in block) {
            for (const row of block.cells) for (const cell of row) pieces.push(flatten(cell.text));
        }
        if ("buttons" in block)
            for (const button of block.buttons) pieces.push(flatten(button.text));
        if ("credit" in block) pieces.push(flatten(block.credit));
        if ("caption" in block && block.caption !== undefined) {
            // A table's caption is a rich text, the others are objects with their own text and credit.
            if (block.type === "table") pieces.push(flatten(block.caption));
            else {
                const caption = block.caption as RichBlockCaption;
                pieces.push(flatten(caption.text), flatten(caption.credit));
            }
        }
    }
}
