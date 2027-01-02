'use client';

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ExternalLink,
  Laptop,
  List,
  Maximize2,
  Monitor,
  RefreshCw,
  RotateCw,
  Smartphone,
  Tablet,
} from 'lucide-react';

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

export type PreviewDeviceId =
  'full' | 'desktop' | 'laptop' | 'tablet' | 'mobile' | 'small' | 'custom';

export type PreviewDevicePreset = Readonly<{
  id: Exclude<PreviewDeviceId, 'custom'>;
  label: string;
  width: number | null;
  height: number | null;
}>;

/** 기기 에뮬레이터식 프리셋. width가 null이면 팝업 전체 너비를 쓴다. */
export const PREVIEW_DEVICE_PRESETS: readonly PreviewDevicePreset[] = [
  { id: 'full', label: '전체', width: null, height: null },
  { id: 'desktop', label: '데스크톱', width: 1440, height: 900 },
  { id: 'laptop', label: '노트북', width: 1280, height: 800 },
  { id: 'tablet', label: '태블릿', width: 768, height: 1024 },
  { id: 'mobile', label: '모바일', width: 390, height: 844 },
  { id: 'small', label: '소형', width: 360, height: 740 },
];

export const PREVIEW_MIN_WIDTH = 320;
export const PREVIEW_MAX_WIDTH = 1920;

export function clampPreviewWidth(value: number): number {
  if (!Number.isFinite(value)) return 1440;
  return Math.min(
    PREVIEW_MAX_WIDTH,
    Math.max(PREVIEW_MIN_WIDTH, Math.round(value)),
  );
}

/** 현재 너비가 어느 반응형 구간인지 알려 준다(공개 화면 분기 기준과 동일). */
export function previewBreakpointLabel(width: number): string {
  if (width < 640) return '모바일 구간';
  if (width < 768) return '대형 모바일 구간';
  if (width < 1024) return '태블릿 구간';
  if (width < 1280) return '소형 데스크톱 구간';
  return '데스크톱 구간';
}

type PreviewZoom = 'fit' | 1 | 0.75 | 0.5;

const DEVICE_ICONS: Record<PreviewDevicePreset['id'], typeof Monitor> = {
  full: Maximize2,
  desktop: Monitor,
  laptop: Laptop,
  tablet: Tablet,
  mobile: Smartphone,
  small: Smartphone,
};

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

/** 프레임 위에 정확히 맞춘 가로 눈금자. 눈금은 기기 픽셀 단위다. */
function DeviceRuler({
  deviceWidth,
  scale,
}: Readonly<{ deviceWidth: number; scale: number }>) {
  const marks: number[] = [];
  for (let x = 0; x <= deviceWidth; x += 10) marks.push(x);
  const markTop = (x: number) => {
    if (x % 100 === 0) return 14;
    return x % 50 === 0 ? 18 : 22;
  };
  const breakpoints = [640, 768, 1024, 1280].filter((x) => x < deviceWidth);
  return (
    <div
      className="relative h-7 shrink-0 overflow-hidden rounded-t-lg border border-b-0 border-slate-300 bg-slate-50 select-none"
      style={{ width: Math.round(deviceWidth * scale) }}
      role="img"
      aria-label={`콘텐츠 너비 눈금자, 전체 ${deviceWidth}픽셀`}
      data-testid="preview-ruler"
    >
      <svg
        className="block h-7 w-full"
        viewBox={`0 0 ${deviceWidth} 28`}
        preserveAspectRatio="none"
        aria-hidden
      >
        <rect
          x="0"
          y="0"
          width={deviceWidth}
          height="28"
          fill="rgb(248 250 252)"
        />
        {marks.map((x) => (
          <line
            key={x}
            x1={x + 0.5}
            y1={markTop(x)}
            x2={x + 0.5}
            y2="27"
            stroke={x % 100 === 0 ? 'rgb(71 85 105)' : 'rgb(148 163 184)'}
            strokeWidth={1 / Math.max(scale, 0.2)}
            opacity={x % 50 === 0 ? 0.95 : 0.55}
          />
        ))}
        {breakpoints.map((x) => (
          <g key={`bp-${x}`}>
            <line
              x1={x}
              y1="0"
              x2={x}
              y2="28"
              stroke="rgb(217 119 6)"
              strokeWidth={1.4 / Math.max(scale, 0.2)}
              strokeDasharray="3 2"
            />
            <text
              x={x + 3}
              y="10"
              fontSize={10 / Math.max(scale, 0.55)}
              fill="rgb(180 83 9)"
              fontWeight="600"
            >
              {x}
            </text>
          </g>
        ))}
        {marks
          .filter((x) => x % 100 === 0)
          .map((x) => (
            <text
              key={`t-${x}`}
              x={x + 3}
              y="11"
              fontSize={10 / Math.max(scale, 0.55)}
              fill="rgb(71 85 105)"
            >
              {x}
            </text>
          ))}
        <line
          x1={deviceWidth / 2}
          y1="0"
          x2={deviceWidth / 2}
          y2="28"
          stroke="rgb(37 99 235)"
          strokeWidth={1.2 / Math.max(scale, 0.2)}
          opacity="0.7"
        />
      </svg>
      <span className="absolute top-0.5 right-2 rounded bg-slate-900/85 px-1.5 py-0.5 text-[11px] font-semibold text-white tabular-nums">
        {deviceWidth}px
      </span>
    </div>
  );
}

/**
 * 콘텐츠 작성 미리보기 팝업 — 기기 에뮬레이터식 구성.
 * 상단 기기 전환·너비 눈금자 아래에 실제 뷰포트 너비의 iframe으로
 * 공개 화면을 그대로 렌더링하므로 반응형 분기가 실화면과 동일하다.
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

  const [deviceId, setDeviceId] = useState<PreviewDeviceId>('desktop');
  const [customWidth, setCustomWidth] = useState(1024);
  const [customHeight, setCustomHeight] = useState(768);
  const [rotated, setRotated] = useState(false);
  const [zoom, setZoom] = useState<PreviewZoom>('fit');
  const [reloadKey, setReloadKey] = useState(0);
  const [widthText, setWidthText] = useState<string | null>(null);
  const [stageWidth, setStageWidth] = useState(0);
  const [stageHeight, setStageHeight] = useState(0);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const embedSrc = useMemo(() => {
    const p = new URLSearchParams(safeSearchParams.toString());
    p.set(PREVIEW_EMBED_QUERY, '1');
    return `${pathname}?${p.toString()}`;
  }, [pathname, safeSearchParams]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const measure = () => {
      setStageWidth(stage.clientWidth);
      setStageHeight(stage.clientHeight);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      globalThis.addEventListener('resize', measure);
      return () => globalThis.removeEventListener('resize', measure);
    }
    const ro = new ResizeObserver(measure);
    ro.observe(stage);
    return () => ro.disconnect();
  }, [isEmbed]);

  const preset = PREVIEW_DEVICE_PRESETS.find((d) => d.id === deviceId);
  const baseWidth =
    deviceId === 'custom' ? customWidth : (preset?.width ?? null);
  const baseHeight =
    deviceId === 'custom' ? customHeight : (preset?.height ?? null);
  const isFull = baseWidth == null;
  let deviceWidth = baseWidth ?? Math.max(320, stageWidth - 32);
  if (!isFull && rotated && baseHeight != null) deviceWidth = baseHeight;
  let deviceHeight = baseHeight ?? 800;
  if (isFull) deviceHeight = Math.max(320, stageHeight - 96);
  else if (rotated) deviceHeight = baseWidth ?? 800;

  const fitScale =
    stageWidth > 0
      ? Math.min(
          1,
          (stageWidth - 64) / deviceWidth,
          (stageHeight - 120) / deviceHeight,
        )
      : 1;
  const scale = zoom === 'fit' ? Math.max(0.2, fitScale) : zoom;
  const frameWidth = Math.round(deviceWidth * scale);
  const frameHeight = Math.round(deviceHeight * scale);

  const selectDevice = useCallback((id: PreviewDeviceId) => {
    setDeviceId(id);
    setRotated(false);
  }, []);

  const onDragStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragRef.current = { startX: event.clientX, startWidth: deviceWidth };
    const move = (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      const next = clampPreviewWidth(
        drag.startWidth + ((e.clientX - drag.startX) * 2) / scale,
      );
      setDeviceId('custom');
      setRotated(false);
      setCustomWidth(next);
      setCustomHeight((h) => h);
    };
    const up = () => {
      dragRef.current = null;
      globalThis.removeEventListener('pointermove', move);
      globalThis.removeEventListener('pointerup', up);
    };
    globalThis.addEventListener('pointermove', move);
    globalThis.addEventListener('pointerup', up);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // 입력 필드에서 숫자를 치는 중에는 기기 전환 단축키로 가로채지 않는다.
      const target = e.target;
      if (
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        (target instanceof HTMLElement &&
          (target.isContentEditable ||
            target.tagName === 'INPUT' ||
            target.tagName === 'TEXTAREA' ||
            target.tagName === 'SELECT'))
      ) {
        return;
      }
      if (e.key === '1') selectDevice('desktop');
      if (e.key === '2') selectDevice('tablet');
      if (e.key === '3') selectDevice('mobile');
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  }, [selectDevice]);

  if (isEmbed) {
    return <CssThemePreviewScope>{children}</CssThemePreviewScope>;
  }

  const deviceLabel =
    deviceId === 'custom' ? '사용자 너비' : (preset?.label ?? '데스크톱');

  return (
    <div className="flex min-h-screen flex-col bg-slate-200">
      <header
        className="sticky top-0 z-30 shrink-0 border-b border-slate-700 bg-slate-900 text-white shadow-md"
        role="toolbar"
        aria-label="미리보기 기기 전환"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-2">
          <span className="text-sm font-bold tracking-tight">미리보기</span>
          <div
            className="flex items-center gap-0.5 rounded-lg bg-slate-800 p-0.5"
            role="group"
            aria-label="기기 선택"
          >
            {PREVIEW_DEVICE_PRESETS.map((device) => {
              const Icon = DEVICE_ICONS[device.id];
              const active = deviceId === device.id;
              return (
                <button
                  key={device.id}
                  type="button"
                  onClick={() => selectDevice(device.id)}
                  aria-pressed={active}
                  aria-label={`${device.label}${device.width ? ` ${device.width}픽셀` : ''} 미리보기`}
                  className={cn(
                    'inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium whitespace-nowrap transition-colors',
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-700 hover:text-white',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden />
                  {device.label}
                  {device.width ? (
                    <span className="text-[11px] tabular-nums opacity-60">
                      {device.width}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2" aria-label="사용자 너비">
            <input
              type="range"
              min={PREVIEW_MIN_WIDTH}
              max={PREVIEW_MAX_WIDTH}
              step={2}
              value={clampPreviewWidth(deviceWidth)}
              onChange={(e) => {
                setDeviceId('custom');
                setRotated(false);
                setCustomWidth(clampPreviewWidth(Number(e.target.value)));
              }}
              className="w-28 accent-amber-400"
              aria-label="미리보기 너비 조절"
            />
            <label className="flex items-center gap-1 text-[13px] text-slate-300">
              <input
                type="number"
                min={PREVIEW_MIN_WIDTH}
                max={PREVIEW_MAX_WIDTH}
                value={widthText ?? deviceWidth}
                onChange={(e) => {
                  // 입력 중에는 clamp하지 않는다. 지우고 다시 치는 동안
                  // 최소 너비로 튀지 않게 하고, 확정은 blur/Enter에서 한다.
                  setWidthText(e.target.value);
                  const parsed = Number(e.target.value);
                  if (
                    e.target.value.trim() !== '' &&
                    Number.isFinite(parsed) &&
                    parsed >= PREVIEW_MIN_WIDTH &&
                    parsed <= PREVIEW_MAX_WIDTH
                  ) {
                    setDeviceId('custom');
                    setRotated(false);
                    setCustomWidth(Math.round(parsed));
                  }
                }}
                onBlur={(e) => {
                  setDeviceId('custom');
                  setRotated(false);
                  setCustomWidth(clampPreviewWidth(Number(e.target.value)));
                  setWidthText(null);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') e.currentTarget.blur();
                }}
                className="h-8 w-[4.5rem] rounded-md border border-slate-600 bg-slate-800 px-2 text-right text-[13px] text-white tabular-nums"
                aria-label="미리보기 너비 픽셀"
              />
              px
            </label>
          </div>

          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => setRotated((v) => !v)}
              disabled={isFull}
              aria-pressed={rotated}
              aria-label="기기 회전"
              className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium text-slate-200 transition-colors hover:bg-slate-700 disabled:opacity-40"
            >
              <RotateCw className="h-4 w-4" aria-hidden /> 회전
            </button>
            <label className="flex items-center gap-1 text-[13px] text-slate-300">
              배율
              <select
                value={String(zoom)}
                onChange={(e) => {
                  const v = e.target.value;
                  setZoom(v === 'fit' ? 'fit' : (Number(v) as PreviewZoom));
                }}
                className="h-8 rounded-md border border-slate-600 bg-slate-800 px-1.5 text-[13px] text-white"
                aria-label="미리보기 배율"
              >
                <option value="fit">맞춤</option>
                <option value="1">100%</option>
                <option value="0.75">75%</option>
                <option value="0.5">50%</option>
              </select>
            </label>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              aria-label="미리보기 새로고침"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-slate-700"
            >
              <RefreshCw className="h-4 w-4" aria-hidden />
            </button>
            <a
              href={embedSrc}
              target="_blank"
              rel="noreferrer"
              aria-label="새 창에서 실제 화면 열기"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-200 transition-colors hover:bg-slate-700"
            >
              <ExternalLink className="h-4 w-4" aria-hidden />
            </a>
          </div>
        </div>
      </header>

      <div
        ref={stageRef}
        className="relative flex min-h-0 flex-1 flex-col items-center overflow-auto px-4 pt-3 pb-4"
        style={{
          backgroundImage:
            'radial-gradient(circle, rgb(148 163 184 / 0.45) 1px, transparent 1px)',
          backgroundSize: '18px 18px',
        }}
      >
        <DeviceRuler deviceWidth={deviceWidth} scale={scale} />
        <div
          className="relative shrink-0"
          style={{ width: frameWidth, height: frameHeight + 36 }}
        >
          <div
            className="absolute top-0 left-0 origin-top-left overflow-hidden rounded-b-xl border border-slate-300 bg-white shadow-[0_18px_50px_-12px_rgb(15_23_42/0.45)]"
            style={{
              width: deviceWidth,
              height: deviceHeight + 36 / scale,
              transform: `scale(${scale})`,
            }}
          >
            <div
              className="flex items-center gap-2 border-b border-slate-200 bg-slate-100 px-3"
              style={{ height: 36 / scale }}
              aria-hidden
            >
              <span className="flex gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </span>
              <span className="min-w-0 flex-1 truncate rounded-md bg-white px-2.5 py-1 text-center text-xs text-slate-500">
                {pathname}
              </span>
              <span className="text-xs font-medium text-slate-500 tabular-nums">
                {deviceWidth} × {deviceHeight}
              </span>
            </div>
            <iframe
              key={reloadKey}
              title={`${deviceLabel} 미리보기`}
              className="block border-0 bg-white"
              style={{ width: deviceWidth, height: deviceHeight }}
              src={embedSrc}
            />
          </div>
          <div
            role="slider"
            aria-label="오른쪽 가장자리를 끌어 너비 조절"
            aria-valuemin={PREVIEW_MIN_WIDTH}
            aria-valuemax={PREVIEW_MAX_WIDTH}
            aria-valuenow={deviceWidth}
            tabIndex={0}
            onPointerDown={onDragStart}
            onKeyDown={(e) => {
              if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
              setDeviceId('custom');
              setRotated(false);
              setCustomWidth(
                clampPreviewWidth(
                  deviceWidth + (e.key === 'ArrowRight' ? 10 : -10),
                ),
              );
            }}
            className="absolute top-10 -right-2 flex h-24 w-4 cursor-ew-resize touch-none items-center justify-center rounded-full bg-slate-700/80 shadow hover:bg-slate-900"
          >
            <span className="h-10 w-1 rounded bg-white/80" aria-hidden />
          </div>
        </div>
        <p className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs font-medium text-slate-600">
          <span>
            {deviceLabel} · {deviceWidth} × {deviceHeight}px
          </span>
          <span aria-hidden>·</span>
          <span>{previewBreakpointLabel(deviceWidth)}</span>
          <span aria-hidden>·</span>
          <span>배율 {Math.round(scale * 100)}%</span>
          <span aria-hidden>·</span>
          <span>오른쪽 손잡이를 끌면 너비가 바뀝니다</span>
        </p>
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
