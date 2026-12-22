/**
 * Escapes Markdown (V1) in a whole report. Unlike `Escape.markdownV1`, which is for a single name,
 * it leaves "[text](url)" alone: the reports use it for their own links.
 */
export function prepareStringForMarkdown(str: string): string {
    return str.replace(/[_*`]|\[(?![^[\]]*\]\()/g, "\\$&");
}
