import type { CSSProperties } from 'react';

import type { ContentBlockViewProps } from '../../manifest';
import type { BlockViewProps, HeadingBlockData } from '../../types';

import { cn } from '@sunset/ui';

const ALIGN_CLASS: Record<HeadingBlockData['align'], string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

const LEVEL_CLASS: Record<HeadingBlockData['level'], string> = {
  2: 'text-2xl md:text-3xl',
  3: 'text-xl md:text-2xl',
  4: 'text-lg md:text-xl',
};

const VARIANT_STYLE: Record<HeadingBlockData['variant'], CSSProperties> = {
  default: { color: 'var(--block-heading-color, #0f172a)' },
  accent: { color: 'var(--block-point-color, #1d4ed8)' },
};

export function HeadingBlockView({ data }: BlockViewProps<HeadingBlockData>) {
  const className = cn(
    'break-words font-semibold leading-tight',
    ALIGN_CLASS[data.align],
    LEVEL_CLASS[data.level],
  );
  if (data.level === 2) {
    return <h2 className={className} style={VARIANT_STYLE[data.variant]}>{data.text}</h2>;
  }
  if (data.level === 3) {
    return <h3 className={className} style={VARIANT_STYLE[data.variant]}>{data.text}</h3>;
  }
  return <h4 className={className} style={VARIANT_STYLE[data.variant]}>{data.text}</h4>;
}

function headingLevelToTag(level: unknown): 'h2' | 'h3' | 'h4' {
  if (level === 2) return 'h2';
  if (level === 3) return 'h3';
  return 'h4';
}

const SERVER_LEVEL_CLASS: Record<string, string> = {
  h2: 'text-[22px] leading-snug sm:text-2xl',
  h3: 'text-lg leading-snug sm:text-xl',
  h4: 'text-base leading-snug sm:text-lg',
};

export function HeadingServerView({ block }: ContentBlockViewProps) {
  const data: any = block.data ?? {};
  const Tag = headingLevelToTag(data.level);
  let align = 'text-left';
  if (data.align === 'center') align = 'text-center';
  if (data.align === 'right') align = 'text-right';
  const levelClass = SERVER_LEVEL_CLASS[Tag as keyof typeof SERVER_LEVEL_CLASS];
  const accent = data.variant === 'accent';
  return (
    <Tag
      className={`break-keep font-extrabold tracking-tight text-foreground ${levelClass} ${align} ${
        accent && align === 'text-left'
          ? 'border-l-4 border-primary pl-3.5'
          : ''
      }`}
    >
      {typeof data.text === 'string' ? data.text : ''}
    </Tag>
  );
}
