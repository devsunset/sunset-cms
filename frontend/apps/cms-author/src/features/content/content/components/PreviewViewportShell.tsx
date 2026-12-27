'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Monitor, Smartphone } from 'lucide-react';

import { cn } from '@sunset/ui';

/** iframe 내부 전용 — 뷰포트 폭이 좁아져 `md:` 분기가 발행·퍼블과 동일하게 동작 */
export const PREVIEW_EMBED_QUERY = 'previewEmbed';

type PreviewMode = 'web' | 'mobile';

/**
 * 미리보기 로딩·오류 문구를 뷰포트 가운데에 둔다(웹 모드: 툴바 아래 남은 영역 / embed: 전체 화면).
 */
export function PreviewCenteredStatus(
  props: Readonly<{
    children: ReactNode;
    'aria-busy'?: boolean;
  }>,
) {
  const searchParams = useSearchParams();
  const safeSearchParams = useMemo(() => searchParams ?? new URLSearchParams(), [searchParams]);
  const isEmbed = safeSearchParams.get(PREVIEW_EMBED_QUERY) === '1';

  return (
    <div
      className={cn(
        'flex w-full flex-col items-center justify-center px-4 py-8 text-sm text-muted-foreground',
        isEmbed ? 'min-h-screen' : 'min-h-0 flex-1',
      )}
      aria-busy={props['aria-busy']}
    >
      <div className="max-w-md text-center">{props.children}</div>
    </div>
  );
}

/**
 * 미리보기 팝업 상단: 웹·모바일 전환. 모바일은 동일 URL + {@link PREVIEW_EMBED_QUERY}=1 을 iframe 으로 로드.
 */
export function PreviewViewportShell({ children }: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const safeSearchParams = useMemo(() => searchParams ?? new URLSearchParams(), [searchParams]);
  const isEmbed = safeSearchParams.get(PREVIEW_EMBED_QUERY) === '1';

  const [mode, setMode] = useState<PreviewMode>('web');

  const embedSrc = useMemo(() => {
    const p = new URLSearchParams(safeSearchParams.toString());
    p.set(PREVIEW_EMBED_QUERY, '1');
    return `${pathname}?${p.toString()}`;
  }, [pathname, safeSearchParams]);

  if (isEmbed) {
    return <>{children}</>;
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header
        className="sticky top-0 z-30 flex h-11 shrink-0 items-center justify-end gap-1 border-b border-border bg-background/95 px-3 backdrop-blur supports-[backdrop-filter]:bg-background/80"
        role="toolbar"
        aria-label="미리보기 화면 크기"
      >
        <button
          type="button"
          onClick={() => setMode('web')}
          className={cn(
            'inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors',
            mode === 'web'
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
          aria-label="웹(데스크톱) 너비로 미리보기"
          aria-pressed={mode === 'web'}
        >
          <Monitor className="h-5 w-5" aria-hidden />
        </button>
        <button
          type="button"
          onClick={() => setMode('mobile')}
          className={cn(
            'inline-flex h-9 w-9 items-center justify-center rounded-md border transition-colors',
            mode === 'mobile'
              ? 'border-primary bg-primary/10 text-primary'
              : 'border-transparent text-muted-foreground hover:bg-muted hover:text-foreground',
          )}
          aria-label="모바일 너비로 미리보기"
          aria-pressed={mode === 'mobile'}
        >
          <Smartphone className="h-5 w-5" aria-hidden />
        </button>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        {mode === 'web' ? (
          children
        ) : (
          <iframe
            title="모바일 미리보기"
            className="mx-auto block h-[calc(100vh-2.75rem)] w-[390px] max-w-full rounded-lg border border-border bg-background shadow-sm"
            src={embedSrc}
          />
        )}
      </div>
    </div>
  );
}

function PreviewWidthRuler({
  rulerWidthPx,
  contentWidthPx,
  contentOffsetPx,
}: Readonly<{
  rulerWidthPx: number | null;
  contentWidthPx: number | null;
  contentOffsetPx: number | null;
}>) {
  const safeRulerWidth = rulerWidthPx != null && Number.isFinite(rulerWidthPx) && rulerWidthPx > 0 ? rulerWidthPx : null;
  const safeContentWidth =
    contentWidthPx != null && Number.isFinite(contentWidthPx) && contentWidthPx > 0 ? contentWidthPx : null;
  const safeContentOffset =
    contentOffsetPx != null && Number.isFinite(contentOffsetPx) && contentOffsetPx >= 0 ? contentOffsetPx : null;

  const width = safeRulerWidth ?? 0;
  const majorStep = 50;
  const minorStep = 10;
  const microStep = 5;
  const maxMark = width <= 0 ? 0 : Math.max(0, Math.floor(width / majorStep) * majorStep);
  const majorMarks: number[] = [];
  for (let x = 0; x <= maxMark; x += majorStep) {
    majorMarks.push(x);
  }

  const rulerH = 22;

  return (
    <div className="relative h-[22px] w-full select-none overflow-hidden border border-border bg-background shadow-[inset_0_1px_0_rgba(255,255,255,0.9)]" aria-label="가로 룰러">
      <svg className="block h-[22px] w-full" viewBox={`0 0 ${Math.max(1, width)} ${rulerH}`} preserveAspectRatio="none" aria-hidden>
        <rect x="0" y="0" width={Math.max(1, width)} height={String(rulerH)} fill="rgb(248 250 252)" />
        {safeContentWidth != null && safeContentOffset != null ? (
          <rect
            x={Math.max(0, safeContentOffset)}
            y="0"
            width={Math.min(safeContentWidth, Math.max(0, width - Math.max(0, safeContentOffset)))}
            height={String(rulerH)}
            fill="rgb(59 130 246)"
            opacity="0.12"
          />
        ) : null}
        <line x1="0" y1="0.5" x2={Math.max(1, width)} y2="0.5" stroke="rgb(203 213 225)" strokeWidth="1" />
        <line
          x1="0"
          y1={rulerH - 0.5}
          x2={Math.max(1, width)}
          y2={rulerH - 0.5}
          stroke="rgb(203 213 225)"
          strokeWidth="1"
        />

        {width > 0 ? (
          Array.from({ length: Math.floor(width / microStep) + 1 }, (_, i) => i * microStep).map((x) => (
            <line
              key={`u-${x}`}
              x1={x + 0.5}
              y1="17"
              x2={x + 0.5}
              y2="21"
              stroke="rgb(148 163 184)"
              strokeWidth="1"
              opacity="0.55"
            />
          ))
        ) : null}

        {width > 0 ? (
          Array.from({ length: Math.floor(width / minorStep) + 1 }, (_, i) => i * minorStep).map((x) => (
            <line
              key={`m-${x}`}
              x1={x + 0.5}
              y1="15"
              x2={x + 0.5}
              y2="21"
              stroke="rgb(148 163 184)"
              strokeWidth="1"
              opacity="0.75"
            />
          ))
        ) : null}

        {majorMarks.map((x) => (
          <g key={`M-${x}`}>
            <line x1={x + 0.5} y1="12" x2={x + 0.5} y2="21" stroke="rgb(71 85 105)" strokeWidth="1.1" />
            <text
              x={x + 2}
              y="10"
              fontSize="10"
              fontFamily="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Arial"
              fill="rgb(71 85 105)"
            >
              {x}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

/**
 * 전용 미리보기 URL 등에서 본문 폭만 맞춘다(상단 룰러 없음).
 */
export function PreviewContentLayout(props: Readonly<{ children: ReactNode }>) {
  return (
    <main className="min-h-screen bg-background">
      <div className="p-4">
        <div className="mx-auto max-w-3xl">{props.children}</div>
      </div>
    </main>
  );
}

/**
 * 콘텐츠 편집 화면 퍼블리셔 미리보기(스튜디오 캔버스) 전용 — 본문 폭 가로 룰러 + max-w-3xl 본문.
 */
export function PreviewRulerLayout(props: Readonly<{ children: ReactNode }>) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [rulerWidthPx, setRulerWidthPx] = useState<number | null>(null);
  const [contentWidthPx, setContentWidthPx] = useState<number | null>(null);
  const [contentOffsetPx, setContentOffsetPx] = useState<number | null>(null);

  useLayoutEffect(() => {
    const track = trackRef.current;
    const content = contentRef.current;
    if (!track || !content) return;

    const measure = () => {
      const nextRuler = Math.round(track.clientWidth);
      const nextContent = Math.round(content.clientWidth);
      const trackRect = track.getBoundingClientRect();
      const contentRect = content.getBoundingClientRect();
      const nextOffset = Math.max(0, Math.round(contentRect.left - trackRect.left));

      setRulerWidthPx((prev) => (prev === nextRuler ? prev : nextRuler));
      setContentWidthPx((prev) => (prev === nextContent ? prev : nextContent));
      setContentOffsetPx((prev) => (prev === nextOffset ? prev : nextOffset));
    };

    measure();
    requestAnimationFrame(() => {
      measure();
    });

    const ro = new ResizeObserver(() => {
      measure();
    });
    ro.observe(track);
    ro.observe(content);

    const onScroll = () => {
      measure();
    };
    globalThis.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      ro.disconnect();
      globalThis.removeEventListener('scroll', onScroll);
    };
  }, []);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="sticky top-0 z-20 bg-white">
        <div className="w-full px-4 pt-2">
          <div ref={trackRef} className="w-full">
            <PreviewWidthRuler
              rulerWidthPx={rulerWidthPx}
              contentWidthPx={contentWidthPx}
              contentOffsetPx={contentOffsetPx}
            />
          </div>
        </div>
      </div>
      <div className="p-4">
        <div ref={contentRef} className="mx-auto max-w-3xl">
          {props.children}
        </div>
      </div>
    </div>
  );
}
