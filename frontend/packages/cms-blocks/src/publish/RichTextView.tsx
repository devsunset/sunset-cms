/**
 * Rich HTML slot. `sanitizeHtml`을 넘기지 않으면 기본 sanitize를 적용한다
 * (호출부가 빠뜨려도 스크립트가 그대로 렌더링되지 않게).
 */
import { sanitizeRichTextHtml } from '../content/sanitize-rich-html';
import type { BlockRootProps, SanitizeHtmlFn } from '../manifest';
import { blockRootAttrs } from './block-root';

import './rich-text-lexical.css';

/** 한 라운드: `&amp;` 먼저 풀어 `&amp;lt;` → `&lt;` → `<` 이 되도록 한다. */
function decodeHtmlEntitiesOneRound(s: string): string {
  return (
    s
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&#34;', '"')
      .replaceAll('&#39;', "'")
      .replaceAll('&#x27;', "'")
      .replaceAll('&apos;', "'")
      // 숫자/16진 엔티티 (Lexical·DB 이스케이프 복원)
      .replaceAll(/&#(\d{1,7});/g, (match, dec: string) => {
        const code = Number.parseInt(dec, 10);
        if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) {
          return match;
        }
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      })
      .replaceAll(/&#x([\da-f]{1,6});/gi, (match, hex: string) => {
        const code = Number.parseInt(hex, 16);
        if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) {
          return match;
        }
        try {
          return String.fromCodePoint(code);
        } catch {
          return match;
        }
      })
  );
}

function normalizeRichHtml(raw: string): string {
  let next = raw;

  // 과거 데이터 중 JSON 문자열로 한 번 더 감싼 HTML을 복원한다.
  if (next.startsWith('"') && next.endsWith('"')) {
    try {
      const parsed = JSON.parse(next);
      if (typeof parsed === 'string') {
        next = parsed;
      }
    } catch {
      // no-op
    }
  }

  // 이중 인코딩(&amp;lt; …)까지 풀기 위해 라운드를 반복한다.
  for (let i = 0; i < 12; i += 1) {
    const decoded = decodeHtmlEntitiesOneRound(next);
    if (decoded === next) {
      break;
    }
    next = decoded;
  }

  return next;
}

export function RichTextView({
  html,
  className,
  sanitizeHtml,
  rootProps,
}: {
  readonly html: string;
  readonly className?: string;
  readonly sanitizeHtml?: SanitizeHtmlFn;
  readonly rootProps?: BlockRootProps;
}) {
  const normalized = normalizeRichHtml(html);
  const safe = sanitizeHtml
    ? sanitizeHtml(normalized)
    : sanitizeRichTextHtml(normalized);
  const proseClass = className ?? 'prose prose-sm max-w-none';
  return (
    <div
      {...blockRootAttrs(
        rootProps,
        `rich-text-html lexical-rich-html ${proseClass}`,
      )}
      dangerouslySetInnerHTML={{ __html: safe }}
      suppressHydrationWarning
    />
  );
}
