import * as React from 'react';

import { cn } from '../../lib/utils';

/**
 * 전 메뉴 공통 페이지 제목. 크기·굵기·설명 문구 스타일을 한곳에서 통일한다
 * (기존 24px/18px 혼재 해소). 기본 h1, 섹션 제목으로 쓸 때는 as="h2".
 */
export type PageTitleProps = {
  title: React.ReactNode;
  description?: React.ReactNode;
  as?: 'h1' | 'h2';
  /** 제목 오른쪽 액션 영역 */
  actions?: React.ReactNode;
  className?: string;
  titleClassName?: string;
  descriptionClassName?: string;
};

function PageTitle({
  title,
  description,
  as: Heading = 'h1',
  actions,
  className,
  titleClassName,
  descriptionClassName,
}: PageTitleProps) {
  const heading = (
    <Heading
      className={cn(
        'min-w-0 truncate text-xl font-semibold leading-tight tracking-tight text-foreground',
        titleClassName,
      )}
      title={typeof title === 'string' ? title : undefined}
    >
      {title}
    </Heading>
  );
  const descriptionNode = description ? (
    <p className={cn('mt-1 text-[13px] leading-snug text-muted-foreground', descriptionClassName)}>
      {description}
    </p>
  ) : null;

  if (actions == null && descriptionNode == null) {
    return <div className={className}>{heading}</div>;
  }
  return (
    <div
      className={cn(
        'flex flex-wrap items-end justify-between gap-x-4 gap-y-3',
        className,
      )}
    >
      <div className="min-w-[min(100%,12rem)] flex-1">
        {heading}
        {descriptionNode}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

export { PageTitle };
