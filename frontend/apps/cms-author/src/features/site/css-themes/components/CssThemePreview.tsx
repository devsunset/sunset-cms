'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  buildCssThemePreviewHtml,
  CSS_THEME_HOVER_MESSAGE_TYPE,
  CSS_THEME_SET_CSS_MESSAGE_TYPE,
  sanitizeCssThemeHoverKeys,
} from '@/features/site/css-themes/lib/css-theme-preview-html';

export type PreviewDevice = 'DESKTOP' | 'TABLET' | 'MOBILE';
export type PreviewCompareMode = 'BEFORE' | 'AFTER' | 'SPLIT';

export const PREVIEW_DEVICE_OPTIONS: ReadonlyArray<
  Readonly<{ value: PreviewDevice; label: string; width: number }>
> = [
  { value: 'DESKTOP', label: '데스크톱', width: 960 },
  { value: 'TABLET', label: '태블릿', width: 768 },
  { value: 'MOBILE', label: '모바일', width: 390 },
];

type Props = Readonly<{
  afterCssText: string;
  beforeCssText: string;
  device: PreviewDevice;
  compareMode: PreviewCompareMode;
}>;

/**
 * 공개 화면 축소 모형 미리보기.
 * 테마 CSS를 iframe 문서에 그대로 적용하므로 토큰뿐 아니라 영역·블록·
 * 화면 선택자 규칙(레이아웃·타이포)까지 실제 모습으로 보인다.
 * 영역에 마우스를 올리면 그 영역이 쓰는 CSS 키를 상단 칩으로 보여준다.
 *
 * 편집 중 CSS가 바뀌어도 iframe을 다시 로드하지 않는다. postMessage로
 * 테마 style만 교체해 스크롤 위치와 호버 상태가 유지된다.
 */
export function CssThemePreview({
  afterCssText,
  beforeCssText,
  device,
  compareMode,
}: Props) {
  const [splitPercent, setSplitPercent] = useState(50);
  const [hoverKeys, setHoverKeys] = useState<readonly string[]>([]);
  const frameWindowsRef = useRef<Set<Window>>(new Set());
  const width =
    PREVIEW_DEVICE_OPTIONS.find((option) => option.value === device)?.width ??
    960;

  const registerFrame = useCallback((win: Window | null) => {
    if (win != null) frameWindowsRef.current.add(win);
  }, []);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      // 우리 미리보기 iframe에서 온 메시지만 받는다. 다른 창·프레임이
      // 같은 타입으로 보내도 칩이 바뀌지 않는다.
      if (
        event.source == null ||
        !frameWindowsRef.current.has(event.source as Window)
      ) {
        return;
      }
      const data = event.data as
        { type?: string; keys?: unknown } | null | undefined;
      if (data?.type !== CSS_THEME_HOVER_MESSAGE_TYPE) return;
      setHoverKeys(sanitizeCssThemeHoverKeys(data.keys));
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, []);

  return (
    <div className="space-y-2">
      <div
        className="flex min-h-6 flex-wrap items-center gap-1.5"
        aria-live="polite"
      >
        <span className="text-muted-foreground text-xs font-semibold">
          호버 키
        </span>
        {hoverKeys.length === 0 ? (
          <span className="text-muted-foreground text-xs">
            미리보기 영역에 마우스를 올리면 사용하는 CSS 키가 표시됩니다.
          </span>
        ) : (
          hoverKeys.map((key) => (
            <code
              key={key}
              className="border-border bg-muted text-foreground rounded-full border px-2 py-px font-mono text-[11px] font-semibold"
            >
              {key}
            </code>
          ))
        )}
      </div>

      <div className="border-border bg-muted/60 overflow-x-auto rounded-lg border p-3">
        <div
          className="border-border relative mx-auto overflow-hidden rounded-md border shadow-sm transition-[width] duration-200"
          style={{ width: `min(100%, ${width}px)` }}
          onMouseLeave={() => setHoverKeys([])}
        >
          {compareMode === 'SPLIT' ? (
            <>
              <PreviewFrame
                cssText={afterCssText}
                title="적용 후 미리보기"
                onFrameWindow={registerFrame}
              />
              <div
                className="absolute inset-0 overflow-hidden"
                style={{ clipPath: `inset(0 ${100 - splitPercent}% 0 0)` }}
                aria-hidden
              >
                <PreviewFrame
                  cssText={beforeCssText}
                  title="적용 전 미리보기"
                  onFrameWindow={registerFrame}
                />
              </div>
              <div
                className="bg-foreground/70 pointer-events-none absolute inset-y-0 w-0.5"
                style={{ left: `${splitPercent}%` }}
                aria-hidden
              />
              <span className="absolute top-2 left-2 rounded bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                적용 전
              </span>
              <span className="absolute top-2 right-2 rounded bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                적용 후
              </span>
            </>
          ) : (
            <PreviewFrame
              cssText={compareMode === 'BEFORE' ? beforeCssText : afterCssText}
              title="CSS 테마 미리보기"
              onFrameWindow={registerFrame}
            />
          )}
        </div>
      </div>

      {compareMode === 'SPLIT' ? (
        <label className="text-muted-foreground flex items-center gap-3 text-xs font-semibold">
          <span className="shrink-0">전후 비교</span>
          <input
            type="range"
            min={0}
            max={100}
            value={splitPercent}
            onChange={(event) => setSplitPercent(Number(event.target.value))}
            aria-label="적용 전후 비교 위치"
            className="accent-foreground w-full"
          />
          <span className="w-10 shrink-0 text-right tabular-nums">
            {splitPercent}%
          </span>
        </label>
      ) : null}
    </div>
  );
}

function PreviewFrame({
  cssText,
  title,
  onFrameWindow,
}: Readonly<{
  cssText: string;
  title: string;
  onFrameWindow: (win: Window | null) => void;
}>) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  // srcDoc은 처음 한 번만 만든다. 이후 CSS 변경은 postMessage로 style만
  // 교체하므로 iframe 리로드·스크롤 초기화가 없다.
  const [initialSrcDoc] = useState(() => buildCssThemePreviewHtml(cssText));
  const latestCssRef = useRef(cssText);
  latestCssRef.current = cssText;

  const postCss = useCallback((nextCssText: string) => {
    // sandbox(allow-scripts만) iframe은 opaque origin이라 targetOrigin은
    // '*'여야 닿는다. 수신 쪽은 메시지 타입·길이를 검증한다.
    frameRef.current?.contentWindow?.postMessage(
      { type: CSS_THEME_SET_CSS_MESSAGE_TYPE, cssText: nextCssText },
      '*',
    );
  }, []);

  useEffect(() => {
    if (!loaded) return;
    // 편집 타이핑마다 보내지 않게 짧게 디바운스한다.
    const timer = globalThis.setTimeout(() => postCss(cssText), 150);
    return () => globalThis.clearTimeout(timer);
  }, [cssText, loaded, postCss]);

  return (
    <iframe
      ref={frameRef}
      title={title}
      srcDoc={initialSrcDoc}
      sandbox="allow-scripts"
      className="block h-[720px] w-full border-0 bg-white"
      onLoad={() => {
        onFrameWindow(frameRef.current?.contentWindow ?? null);
        setLoaded(true);
        // 로드 전에 바뀐 CSS가 있으면 최신 값으로 맞춘다.
        postCss(latestCssRef.current);
      }}
    />
  );
}
