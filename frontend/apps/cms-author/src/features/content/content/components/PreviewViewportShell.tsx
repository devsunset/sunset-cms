'use client';

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { ArrowLeft, List, Monitor, Smartphone } from 'lucide-react';

import { CssThemePreviewScope } from '@/features/site/css-themes/components/CssThemePreviewScope';

import { cn } from '@sunset/ui';

/** 미리보기 오류·빈 상태: 안내 + 복귀 버튼(빈 화면 방지) */
export function PreviewErrorStatus(props: Readonly<{ message?: string }>) {
  return (
    <PreviewCenteredStatus>
      <p className="text-foreground text-base font-semibold break-keep">
        {props.message ?? '콘텐츠 미리보기를 표시할 수 없습니다.'}
      </p>
      <p className="text-muted-foreground mt-2 text-sm break-keep">
        콘텐츠가 삭제됐거나 접근 권한이 없을 수 있습니다. 목록에서 다시 선택해
        주세요.
      </p>
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => globalThis.history.back()}
          className="border-border bg-background text-foreground hover:bg-muted inline-flex h-9 items-center justify-center gap-1.5 rounded-md border px-4 text-sm font-medium transition-colors"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden />
          이전 화면으로
        </button>
        <a
          href="/admin/content/contents"
          className="bg-primary text-primary-foreground inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-4 text-sm font-semibold transition-opacity hover:opacity-90"
        >
          <List className="h-4 w-4" aria-hidden />
          콘텐츠 목록으로
        </a>
      </div>
    </PreviewCenteredStatus>
  );
}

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
  const safeSearchParams = useMemo(
    () => searchParams ?? new URLSearchParams(),
    [searchParams],
  );
  const isEmbed = safeSearchParams.get(PREVIEW_EMBED_QUERY) === '1';

  return (
    <div
      className={cn(
        'text-muted-foreground flex w-full flex-col items-center justify-center px-4 py-8 text-sm',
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
export function PreviewViewportShell({
  children,
}: Readonly<{ children: ReactNode }>) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const safeSearchParams = useMemo(
    () => searchParams ?? new URLSearchParams(),
    [searchParams],
  );
  const isEmbed = safeSearchParams.get(PREVIEW_EMBED_QUERY) === '1';

  const [mode, setMode] = useState<PreviewMode>('web');

  const embedSrc = useMemo(() => {
    const p = new URLSearchParams(safeSearchParams.toString());
    p.set(PREVIEW_EMBED_QUERY, '1');
    return `${pathname}?${p.toString()}`;
  }, [pathname, safeSearchParams]);

  if (isEmbed) {
    return <CssThemePreviewScope>{children}</CssThemePreviewScope>;
  }

  return (
    <div className="bg-background flex min-h-screen flex-col">
      <header
        className="border-border bg-background sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b px-3"
        role="toolbar"
        aria-label="미리보기 화면 크기"
      >
        <span className="text-foreground text-sm font-semibold">미리보기</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMode('web')}
            className={cn(
              'inline-flex h-9 w-[5.5rem] items-center justify-center gap-1.5 rounded-md border text-sm font-medium transition-colors',
              mode === 'web'
                ? 'border-primary bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground border-transparent',
            )}
            aria-label="웹(데스크톱) 너비로 미리보기"
            aria-pressed={mode === 'web'}
          >
            <Monitor className="h-[18px] w-[18px] shrink-0" aria-hidden />웹
          </button>
          <button
            type="button"
            onClick={() => setMode('mobile')}
            className={cn(
              'inline-flex h-9 w-[5.5rem] items-center justify-center gap-1.5 rounded-md border text-sm font-medium transition-colors',
              mode === 'mobile'
                ? 'border-primary bg-primary/10 text-primary'
                : 'text-muted-foreground hover:bg-muted hover:text-foreground border-transparent',
            )}
            aria-label="모바일 너비로 미리보기"
            aria-pressed={mode === 'mobile'}
          >
            <Smartphone className="h-[18px] w-[18px] shrink-0" aria-hidden />
            모바일
          </button>
        </div>
      </header>
      <div className="flex min-h-0 flex-1 flex-col">
        {mode === 'web' ? (
          <CssThemePreviewScope>{children}</CssThemePreviewScope>
        ) : (
          <iframe
            title="모바일 미리보기"
            className="border-border bg-background mx-auto block h-[calc(100vh-3rem)] w-[390px] max-w-full rounded-lg border shadow-sm"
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
  const safeRulerWidth =
    rulerWidthPx != null && Number.isFinite(rulerWidthPx) && rulerWidthPx > 0
      ? rulerWidthPx
      : null;
  const safeContentWidth =
    contentWidthPx != null &&
    Number.isFinite(contentWidthPx) &&
    contentWidthPx > 0
      ? contentWidthPx
      : null;
  const safeContentOffset =
    contentOffsetPx != null &&
    Number.isFinite(contentOffsetPx) &&
    contentOffsetPx >= 0
      ? contentOffsetPx
      : null;

  const width = safeRulerWidth ?? 0;
  const majorStep = 50;
  const minorStep = 10;
  const microStep = 5;
  const maxMark =
    width <= 0 ? 0 : Math.max(0, Math.floor(width / majorStep) * majorStep);
  const majorMarks: number[] = [];
  for (let x = 0; x <= maxMark; x += majorStep) {
    majorMarks.push(x);
  }

  const rulerH = 22;

  return (
    <div
      className="border-border bg-background relative h-[22px] w-full overflow-hidden border shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] select-none"
      aria-label="가로 룰러"
    >
      <svg
        className="block h-[22px] w-full"
        viewBox={`0 0 ${Math.max(1, width)} ${rulerH}`}
        preserveAspectRatio="none"
        aria-hidden
      >
        <rect
          x="0"
          y="0"
          width={Math.max(1, width)}
          height={String(rulerH)}
          fill="rgb(248 250 252)"
        />
        {safeContentWidth == null || safeContentOffset == null ? null : (
          <rect
            x={Math.max(0, safeContentOffset)}
            y="0"
            width={Math.min(
              safeContentWidth,
              Math.max(0, width - Math.max(0, safeContentOffset)),
            )}
            height={String(rulerH)}
            fill="rgb(59 130 246)"
            opacity="0.12"
          />
        )}
        <line
          x1="0"
          y1="0.5"
          x2={Math.max(1, width)}
          y2="0.5"
          stroke="rgb(203 213 225)"
          strokeWidth="1"
        />
        <line
          x1="0"
          y1={rulerH - 0.5}
          x2={Math.max(1, width)}
          y2={rulerH - 0.5}
          stroke="rgb(203 213 225)"
          strokeWidth="1"
        />

        {width > 0
          ? Array.from(
              { length: Math.floor(width / microStep) + 1 },
              (_, i) => i * microStep,
            ).map((x) => (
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
          : null}

        {width > 0
          ? Array.from(
              { length: Math.floor(width / minorStep) + 1 },
              (_, i) => i * minorStep,
            ).map((x) => (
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
          : null}

        {majorMarks.map((x) => (
          <g key={`M-${x}`}>
            <line
              x1={x + 0.5}
              y1="12"
              x2={x + 0.5}
              y2="21"
              stroke="rgb(71 85 105)"
              strokeWidth="1.1"
            />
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
    <main className="bg-background min-h-screen">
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
      const nextOffset = Math.max(
        0,
        Math.round(contentRect.left - trackRect.left),
      );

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
