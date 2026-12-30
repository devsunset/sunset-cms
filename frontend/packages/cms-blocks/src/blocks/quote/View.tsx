import type { ContentBlockViewProps } from '../../manifest';
import { blockRootAttrs } from '../../publish/block-root';
import type { BlockViewProps, QuoteBlockData } from '../../types';

import { cn } from '@sunset/ui';

const ALIGN_CLASS: Record<QuoteBlockData['align'], string> = {
  left: 'text-left',
  center: 'text-center',
};

/** 인용: 앰버 헤어라인 + 큰 본문 타이포. 배경 상자는 쓰지 않는다. */
export function QuoteBlockView({
  data,
  rootProps,
}: BlockViewProps<QuoteBlockData>) {
  const emphasis = data.variant === 'emphasis';
  return (
    <figure
      {...blockRootAttrs(
        rootProps,
        cn(
          'border-l-2 py-1 pr-2 pl-6',
          emphasis ? 'border-primary' : 'border-[hsl(var(--sunset-amber))]',
          ALIGN_CLASS[data.align],
        ),
      )}
    >
      <blockquote className="text-foreground text-xl leading-relaxed font-normal tracking-tight break-keep whitespace-pre-line">
        &ldquo;{data.quote}&rdquo;
      </blockquote>
      {data.cite.trim().length > 0 ? (
        <figcaption className="text-muted-foreground mt-2.5 text-sm">
          — {data.cite}
        </figcaption>
      ) : null}
    </figure>
  );
}

export function QuoteServerView({ block, rootProps }: ContentBlockViewProps) {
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
  const emphasis = data.variant === 'emphasis';
  return (
    <figure
      {...blockRootAttrs(
        rootProps,
        `border-l-2 py-1 pr-2 pl-6 ${align} ${
          emphasis ? 'border-primary' : 'border-[hsl(var(--sunset-amber))]'
        }`,
      )}
    >
      <blockquote className="text-foreground text-xl leading-relaxed font-normal tracking-tight break-keep whitespace-pre-line">
        &ldquo;{text}&rdquo;
      </blockquote>
      {cite.length > 0 ? (
        <figcaption className="text-muted-foreground mt-2.5 text-sm">
          — {cite}
        </figcaption>
      ) : null}
    </figure>
  );
}
