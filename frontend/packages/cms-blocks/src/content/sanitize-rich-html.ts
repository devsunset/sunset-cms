import sanitizeHtml from 'sanitize-html';

/** Lexical 본문 + 기존 에디터 HTML 공통 (class/style 일부 허용). 퍼블리셔·Author 미리보기에서 동일 사용. */
export function sanitizeRichTextHtml(bodyHtml = ''): string {
  const trimmed = bodyHtml.trim();
  if (!trimmed) return '';

  return sanitizeHtml(bodyHtml, {
    allowedTags: [
      'p',
      'br',
      'strong',
      'em',
      'b',
      'i',
      'u',
      's',
      'strike',
      'sub',
      'sup',
      /** Lexical TextNode highlight 포맷 — `$generateHtmlFromNodes` 시 `<mark>` 로 출력 */
      'mark',
      'blockquote',
      'ul',
      'ol',
      'li',
      'code',
      'pre',
      'h1',
      'h2',
      'h3',
      'h4',
      'h5',
      'h6',
      'a',
      'span',
      'div',
      'table',
      'thead',
      'tbody',
      'tr',
      'th',
      'td',
      'caption',
      'colgroup',
      'col',
      'img',
      'hr',
    ],
    allowedAttributes: {
      a: ['href', 'target', 'rel', 'class'],
      img: ['src', 'alt', 'width', 'height', 'class', 'loading', 'decoding'],
      td: ['colspan', 'rowspan', 'class'],
      th: ['colspan', 'rowspan', 'class'],
      tr: ['class'],
      table: ['class'],
      thead: ['class'],
      tbody: ['class'],
      /** Lexical QuoteNode·정렬 등 */
      blockquote: ['class', 'style', 'dir'],
      /** Lexical ListNode: start·체크리스트(aria)·li value 등 */
      ol: ['class', 'style', 'dir', 'start', 'reversed', 'type'],
      /** Lexical checklist: `exportDOM` 시 `__lexicalListType="check"` */
      ul: ['class', 'style', 'dir', '__lexicalListType'],
      li: ['class', 'style', 'dir', 'value', 'role', 'tabindex', 'aria-checked'],
      p: ['class', 'dir'],
      span: ['class', 'style'],
      div: ['class', 'style'],
      mark: ['class', 'style'],
      sub: ['class'],
      sup: ['class'],
      code: ['class', 'spellcheck'],
      pre: ['class'],
      hr: ['class'],
    },
    allowedStyles: {
      '*': {
        color: [/^#[0-9a-fA-F]{3,8}$/, /^rgb\(/, /^rgba\(/, /^hsl\(/, /^hsla\(/],
        'background-color': [/^#[0-9a-fA-F]{3,8}$/, /^rgb\(/, /^rgba\(/, /^transparent$/],
        'font-size': [/^\d+(?:px|pt|em|rem|%)$/],
        'font-weight': [/^\d+$/, /^(normal|bold|bolder|lighter)$/],
        'white-space': [/^(pre|pre-wrap|normal)$/],
        'text-align': [/^(left|right|center|justify|start|end)$/],
        'text-decoration': [/^(none|underline|line-through)$/],
      },
    },
    allowedSchemes: ['http', 'https', 'mailto'],
  });
}

