import sanitizeHtml from 'sanitize-html';

import { withPublicHrefSuffix } from './public-href';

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
      li: [
        'class',
        'style',
        'dir',
        'value',
        'role',
        'tabindex',
        'aria-checked',
      ],
      p: ['class', 'style', 'dir'],
      h1: ['class', 'style', 'dir'],
      h2: ['class', 'style', 'dir'],
      h3: ['class', 'style', 'dir'],
      h4: ['class', 'style', 'dir'],
      h5: ['class', 'style', 'dir'],
      h6: ['class', 'style', 'dir'],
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
        color: [
          /^#[0-9a-fA-F]{3,8}$/,
          /^rgb\(/,
          /^rgba\(/,
          /^hsl\(/,
          /^hsla\(/,
        ],
        'background-color': [
          /^#[0-9a-fA-F]{3,8}$/,
          /^rgb\(/,
          /^rgba\(/,
          /^transparent$/,
        ],
        'font-size': [/^\d+(?:px|pt|em|rem|%)$/],
        'font-weight': [/^\d+$/, /^(normal|bold|bolder|lighter)$/],
        'white-space': [/^(pre|pre-wrap|normal)$/],
        'text-align': [/^(left|right|center|justify|start|end)$/],
        'text-decoration': [/^(none|underline|line-through)$/],
        // Lexical 들여쓰기(INDENT)는 margin-inline-start로 내보낸다. 음수·과대값은 막는다.
        'margin-inline-start': [/^(?:0|[1-9]\d{0,2}(?:px|em|rem))$/],
        'margin-inline-end': [/^(?:0|[1-9]\d{0,2}(?:px|em|rem))$/],
      },
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    transformTags: {
      // target=_blank 링크는 rel=noopener noreferrer를 강제하고,
      // 임의 class는 에디터가 쓰는 접두사만 남긴다(UI 위장 방지).
      a: (tagName, attribs) => {
        const next = { ...attribs };
        if (next.href) {
          next.href = withPublicHrefSuffix(next.href);
        }
        if (next.target === '_blank') {
          next.rel = 'noopener noreferrer';
        }
        if (next.class) {
          next.class = next.class
            .split(/\s+/)
            .filter((c) => /^(lexical|sunset|cms)-/.test(c))
            .join(' ');
          if (!next.class) delete next.class;
        }
        return { tagName, attribs: next };
      },
    },
  });
}
