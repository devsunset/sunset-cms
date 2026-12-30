import type { ContentBlockViewProps } from '../../manifest';
import { blockRootAttrs } from '../../publish/block-root';
import type { BlockViewProps, HeadingBlockData } from '../../types';

import { cn } from '@sunset/ui';

const ALIGN_CLASS: Record<HeadingBlockData['align'], string> = {
  left: 'text-left',
  center: 'text-center',
  right: 'text-right',
};

const LEVEL_CLASS: Record<HeadingBlockData['level'], string> = {
  2: 'text-2xl md:text-[28px]',
  3: 'text-xl md:text-2xl',
  4: 'text-lg md:text-xl',
};

/** 강조 변형은 앰버 텍스트로만 구분한다(장식 바 없음). */
function variantClass(variant: HeadingBlockData['variant']): string {
  return variant === 'accent' ? 'text-primary' : 'text-foreground';
}

export function HeadingBlockView({
  data,
  rootProps,
}: BlockViewProps<HeadingBlockData>) {
  const className = cn(
    'break-keep font-semibold leading-snug tracking-tight',
    ALIGN_CLASS[data.align],
    LEVEL_CLASS[data.level],
    variantClass(data.variant),
  );
  if (data.level === 2) {
    return <h2 {...blockRootAttrs(rootProps, className)}>{data.text}</h2>;
  }
  if (data.level === 3) {
    return <h3 {...blockRootAttrs(rootProps, className)}>{data.text}</h3>;
  }
  return <h4 {...blockRootAttrs(rootProps, className)}>{data.text}</h4>;
}

function headingLevelToTag(level: unknown): 'h2' | 'h3' | 'h4' {
  if (level === 2) return 'h2';
  if (level === 3) return 'h3';
  return 'h4';
}

const SERVER_LEVEL_CLASS: Record<string, string> = {
  h2: 'text-2xl leading-snug sm:text-[28px]',
  h3: 'text-xl leading-snug sm:text-2xl',
  h4: 'text-lg leading-snug sm:text-xl',
};

export function HeadingServerView({ block, rootProps }: ContentBlockViewProps) {
  const data: any = block.data ?? {};
  const Tag = headingLevelToTag(data.level);
  let align = 'text-left';
  if (data.align === 'center') align = 'text-center';
  if (data.align === 'right') align = 'text-right';
  const levelClass = SERVER_LEVEL_CLASS[Tag as keyof typeof SERVER_LEVEL_CLASS];
  const accent = data.variant === 'accent';
  if (typeof data.text !== 'string' || data.text.trim().length === 0)
    return null;
  return (
    <Tag
      {...blockRootAttrs(
        rootProps,
        `font-semibold tracking-tight break-keep ${levelClass} ${align} ${
          accent ? 'text-primary' : 'text-foreground'
        }`,
      )}
    >
      {typeof data.text === 'string' ? data.text : ''}
    </Tag>
  );
}
