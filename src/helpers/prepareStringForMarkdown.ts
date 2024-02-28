export function prepareStringForMarkdown(str: string): string {
  return str.replace(/_/gi, "\\_");
}
// .replace(/-/gi, '\\-')
// .replace('~', '\\~')
// .replace(/`/gi, '\\`')
// .replace(/\./g, '\\.')
// .replace(/\</g, '\\<')
// .replace(/\>/g, '\\>');
