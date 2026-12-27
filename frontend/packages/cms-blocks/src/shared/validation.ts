function stripHtmlToText(html: string): string {
  return (
    html
      // remove tags
      .replaceAll(/<[^>]*>/g, ' ')
      // common HTML entities that behave like whitespace
      .replaceAll('&nbsp;', ' ')
      .replaceAll('&#160;', ' ')
      .replaceAll('\u00a0', ' ')
  );
}

export function isBlankRichTextHtml(html: string): boolean {
  const t = stripHtmlToText(html).trim();
  return t.length === 0;
}

