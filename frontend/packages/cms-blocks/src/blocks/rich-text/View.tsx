import { sanitizeRichTextHtml } from '../../content/sanitize-rich-html';
import type { ContentBlockViewProps } from '../../manifest';
import { RichTextView } from '../../publish/RichTextView';
import type { BlockViewProps, RichTextBlockData } from '../../types';

export function RichTextBlockView({ data }: BlockViewProps<RichTextBlockData>) {
  return <RichTextView html={data.html} sanitizeHtml={sanitizeRichTextHtml} />;
}

export function RichTextServerView({ block, sanitizeHtml }: ContentBlockViewProps) {
  const data: any = block.data ?? {};
  const html = typeof data.html === 'string' ? data.html : '';
  return <RichTextView html={html} sanitizeHtml={sanitizeHtml} />;
}
