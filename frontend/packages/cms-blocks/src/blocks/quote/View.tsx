import type { CSSProperties } from 'react';

import type { ContentBlockViewProps } from '../../manifest';
import type { BlockViewProps, QuoteBlockData } from '../../types';

import { cn } from '@sunset/ui';

const ALIGN_CLASS: Record<QuoteBlockData['align'], string> = {
  left: 'text-left',
  center: 'text-center',
};

const VARIANT_STYLE: Record<QuoteBlockData['variant'], CSSProperties> = {
  default: {
    borderColor: 'var(--block-quote-border-color, #cbd5e1)',
    backgroundColor: 'var(--block-quote-bg-color, #f8fafc)',
    color: 'var(--block-quote-text-color, #334155)',
  },
  emphasis: {
    borderColor: 'var(--block-point-color, #3b82f6)',
    backgroundColor: 'var(--block-quote-emphasis-bg-color, #eff6ff)',
    color: 'var(--block-quote-emphasis-text-color, #1e3a8a)',
  },
};

export function QuoteBlockView({ data }: BlockViewProps<QuoteBlockData>) {
  return (
    <figure
      className={cn(
        'rounded-lg border-l-4 px-4 py-3',
        ALIGN_CLASS[data.align],
      )}
      style={VARIANT_STYLE[data.variant]}
    >
      <blockquote className="text-sm leading-relaxed md:text-base">&ldquo;{data.quote}&rdquo;</blockquote>
      {data.cite.trim().length > 0 ? (
        <figcaption className="mt-2 text-xs font-medium opacity-80">- {data.cite}</figcaption>
      ) : null}
    </figure>
  );
}

export function QuoteServerView({ block }: ContentBlockViewProps) {
  const data: any = block.data ?? {};
  // 에디터·기본 템플릿 시드는 quote 필드를 쓴다. 구 데이터의 text도 함께 받는다.
  let text = '';
  if (typeof data.quote === 'string' && data.quote.trim().length > 0) {
    text = data.quote;
  } else if (typeof data.text === 'string') {
    text = data.text;
  }
  const cite = typeof data.cite === 'string' ? data.cite : '';
  if (text.trim().length === 0) return null;
  const align = data.align === 'center' ? 'text-center' : 'text-left';
  // 미리보기(emphasis)와 공개 표시를 일치시킨다: 강조 인용은 포인트 톤으로 구분한다.
  const emphasis = data.variant === 'emphasis';
  return (
    <figure
      className={`rounded-2xl border px-6 py-5 ${align} ${
        emphasis
          ? 'border-l-4 border-primary/50 bg-primary/10'
          : 'border-border bg-muted/60'
      }`}
    >
      <blockquote className="break-keep text-lg font-semibold leading-relaxed text-foreground">
        &ldquo;{text}&rdquo;
      </blockquote>
      {cite.length > 0 ? (
        <figcaption className="mt-2.5 text-sm font-medium text-muted-foreground">— {cite}</figcaption>
      ) : null}
    </figure>
  );
}
