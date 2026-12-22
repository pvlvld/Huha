// The last branch leaves "[text](url)" alone: the reports use it for their own links.
export function prepareStringForMarkdown(str: string): string {
    return str.replace(/[_*`]|\[(?![^[\]]*\]\()/g, "\\$&");
}
// .replace(/-/gi, '\\-')
// .replace('~', '\\~')
// .replace(/`/gi, '\\`')
// .replace(/\./g, '\\.')
// .replace(/\</g, '\\<')
// .replace(/\>/g, '\\>');
