'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ExternalLink,
  Eye,
  FileText,
  Home,
  Menu,
  Monitor,
  RotateCw,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';

import {
  buildLivePreviewUrl,
  buildQuickNavItems,
  type CssThemeQuickNavItem,
  isCssThemeHash,
  resolvePublishOrigin,
} from '@/features/site/css-themes/lib/css-theme-live-preview';
import { fetchCssThemePreviewPost } from '@/features/site/css-themes/services/css-themes';
import type {
  CssThemeMenuTarget,
  CssThemePreviewPost,
} from '@/features/site/css-themes/types';
import { ModalShell } from '@/shared/components/ModalShell';

import { Button, EmptyState, LoadingState } from '@sunset/ui';

export type CssThemeLivePreviewTarget = Readonly<{
  name: string;
  versionNo?: number | null;
  /** 저장된 테마 해시. 없으면 실제 사이트 미리보기를 열 수 없다. */
  hash: string | null;
  /** 저장 전 변경이 있어 저장된 버전 기준으로 여는 경우의 안내. */
  unsavedNotice?: string | null;
  /** 해시가 없을 때 왜 열 수 없는지 안내. */
  unavailableReason?: string | null;
}>;

type Device = 'DESKTOP' | 'TABLET' | 'MOBILE';

const DEVICE_OPTIONS: ReadonlyArray<
  Readonly<{
    value: Device;
    label: string;
    width: number | null;
    icon: typeof Monitor;
  }>
> = [
  { value: 'DESKTOP', label: '데스크톱', width: null, icon: Monitor },
  { value: 'TABLET', label: '태블릿', width: 768, icon: Tablet },
  { value: 'MOBILE', label: '모바일', width: 390, icon: Smartphone },
];

const QUICK_NAV_ICON = {
  MAIN: Home,
  MENU: Menu,
  POST: FileText,
} as const;

type Props = Readonly<{
  target: CssThemeLivePreviewTarget | null;
  menus: readonly CssThemeMenuTarget[];
  onClose: () => void;
}>;

/**
 * 실제 공개 사이트 미리보기 팝업.
 * 선택 테마 해시를 붙여 공개 사이트를 iframe으로 띄우고, 테마가 강제
 * 적용된 상태로 메인→메뉴→게시물을 클릭해 탐색할 수 있다.
 */
export function CssThemeLivePreviewModal({ target, menus, onClose }: Props) {
  const [device, setDevice] = useState<Device>('DESKTOP');
  const [currentPath, setCurrentPath] = useState('/');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [frameLoading, setFrameLoading] = useState(true);
  const [post, setPost] = useState<CssThemePreviewPost | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  const hash =
    target != null && isCssThemeHash(target.hash) ? target.hash : null;
  const open = target != null;

  // 팝업을 열 때마다 메인부터, 게시물 예시는 실제 경로로 조회한다.
  useEffect(() => {
    if (!open) return;
    setCurrentPath('/');
    setDevice('DESKTOP');
    setFrameLoading(true);
    let cancelled = false;
    void fetchCssThemePreviewPost().then((found) => {
      if (!cancelled) setPost(found);
    });
    return () => {
      cancelled = true;
    };
  }, [open, target]);

  const origin = useMemo(
    () =>
      open
        ? resolvePublishOrigin(
            process.env.NEXT_PUBLIC_PUBLISH_SITE_URL,
            window.location.href,
          )
        : '',
    [open],
  );

  const quickNav = useMemo(
    () => buildQuickNavItems({ menus, post }),
    [menus, post],
  );

  const src =
    hash != null && origin.length > 0
      ? buildLivePreviewUrl(origin, currentPath, hash)
      : null;
  const deviceWidth =
    DEVICE_OPTIONS.find((option) => option.value === device)?.width ?? null;

  const goTo = (item: CssThemeQuickNavItem) => {
    setFrameLoading(true);
    setCurrentPath(item.path);
    setReloadNonce((nonce) => nonce + 1);
  };

  const goBack = () => {
    try {
      // history 이동은 교차 origin iframe에서도 허용된다.
      frameRef.current?.contentWindow?.history.back();
    } catch {
      // 막힌 환경에서는 빠른 이동으로 대신한다.
    }
  };

  const reload = () => {
    try {
      // 같은 origin이면 현재 페이지 그대로 새로고침한다.
      frameRef.current?.contentWindow?.location.reload();
      setFrameLoading(true);
    } catch {
      // 교차 origin이면 마지막 빠른 이동 경로로 다시 연다.
      setFrameLoading(true);
      setReloadNonce((nonce) => nonce + 1);
    }
  };

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      innerClassName="flex h-[calc(100dvh-2rem)] w-[calc(100vw-2rem)] max-w-none flex-col"
      ariaLabelledBy="css-theme-live-preview-title"
    >
      <div className="border-border bg-card flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border shadow-2xl">
        {/* 상단 바: 테마 이름 · 기기 전환 · 탐색 액션 */}
        <div className="border-border flex flex-wrap items-center gap-2 border-b px-4 py-2.5">
          <h2
            id="css-theme-live-preview-title"
            className="text-foreground flex min-w-0 items-center gap-2 text-sm font-semibold"
          >
            <Eye className="h-4 w-4 shrink-0" aria-hidden />
            <span className="truncate">
              실제 사이트 미리보기 · {target?.name}
              {target?.versionNo == null ? '' : ` v${target.versionNo}`}
            </span>
          </h2>
          <span className="border-border bg-muted text-muted-foreground hidden max-w-64 truncate rounded-full border px-2 py-0.5 text-[11px] font-semibold lg:inline-block">
            {origin}
            {currentPath}
          </span>

          <div
            className="border-border ml-auto grid grid-cols-3 overflow-hidden rounded-md border"
            role="group"
            aria-label="미리보기 기기"
          >
            {DEVICE_OPTIONS.map((option) => {
              const DeviceIcon = option.icon;
              return (
                <Button
                  key={option.value}
                  type="button"
                  size="sm"
                  variant={device === option.value ? 'default' : 'ghost'}
                  aria-pressed={device === option.value}
                  className="h-8 w-full min-w-24 rounded-none px-3 shadow-none hover:translate-y-0"
                  onClick={() => setDevice(option.value)}
                >
                  <DeviceIcon className="h-3.5 w-3.5" aria-hidden />
                  {option.label}
                </Button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={src == null}
              onClick={goBack}
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
              뒤로
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={src == null}
              onClick={reload}
            >
              <RotateCw className="h-3.5 w-3.5" aria-hidden />
              새로고침
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={src == null}
              onClick={() =>
                src != null && window.open(src, '_blank', 'noopener,noreferrer')
              }
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden />새 창 열기
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              icon={null}
              aria-label="미리보기 닫기"
              className="min-w-0 px-2"
              onClick={onClose}
            >
              <X className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>

        {/* 빠른 이동 */}
        <div
          className="border-border flex items-center gap-1.5 overflow-x-auto border-b px-4 py-2"
          role="group"
          aria-label="빠른 이동"
        >
          <span className="text-muted-foreground shrink-0 text-xs font-semibold">
            빠른 이동
          </span>
          {quickNav.map((item) => {
            const NavIcon = QUICK_NAV_ICON[item.kind];
            const active = currentPath === item.path;
            return (
              <Button
                key={`${item.kind}-${item.path}`}
                type="button"
                size="sm"
                variant={active ? 'default' : 'outline'}
                aria-pressed={active}
                disabled={src == null}
                className="max-w-56 shrink-0"
                onClick={() => goTo(item)}
              >
                <NavIcon className="h-3.5 w-3.5 shrink-0" aria-hidden />
                <span className="truncate">{item.label}</span>
              </Button>
            );
          })}
          <span className="text-muted-foreground ml-auto hidden shrink-0 text-xs xl:inline">
            사이트 안 링크를 눌러도 이 테마가 유지됩니다.
          </span>
        </div>

        {target?.unsavedNotice == null ? null : (
          <p
            role="note"
            className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-xs leading-relaxed text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
          >
            {target.unsavedNotice}
          </p>
        )}

        {/* 실제 사이트 iframe */}
        <div className="bg-muted/60 relative min-h-0 flex-1 overflow-auto p-3">
          {src == null ? (
            <div className="flex h-full items-center justify-center">
              <EmptyState
                title="아직 실제 사이트 미리보기를 열 수 없습니다."
                description={
                  target?.unavailableReason ??
                  '테마를 저장하면 저장된 버전으로 실제 사이트 미리보기를 열 수 있습니다.'
                }
              />
            </div>
          ) : (
            <div
              className="border-border relative mx-auto h-full overflow-hidden rounded-lg border bg-white shadow-sm transition-[width] duration-200"
              style={{
                width:
                  deviceWidth == null ? '100%' : `min(100%, ${deviceWidth}px)`,
              }}
            >
              {frameLoading ? (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80">
                  <LoadingState compact title="공개 사이트를 불러오는 중…" />
                </div>
              ) : null}
              <iframe
                key={`${src}-${reloadNonce}`}
                ref={frameRef}
                title={`${target?.name ?? ''} 테마 실제 사이트 미리보기`}
                src={src}
                className="block h-full w-full border-0 bg-white"
                onLoad={() => setFrameLoading(false)}
              />
            </div>
          )}
        </div>
      </div>
    </ModalShell>
  );
}
