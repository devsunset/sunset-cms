'use client';

import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { formatBytes } from '@/features/assets/constants/asset-upload-policy';
import { getAssetsList } from '@/features/assets/services/assets';
import type { AssetResponse } from '@/features/assets/types/asset';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconChevronLeft, IconChevronRight, IconX } from '@/shared/components/ui-icons';

import { StudioImageAssetPickerContext } from '@sunset/cms-blocks';
import { Button, Input } from '@sunset/ui';

const PAGE_SIZE = 12;

function uploadWebpVariantFromTechnical(asset: AssetResponse): string | null {
  const raw = asset.technicalMetadata?.derivatives;
  if (!Array.isArray(raw)) return null;
  for (const item of raw) {
    if (typeof item !== 'object' || item === null) continue;
    const rec = item as { kind?: unknown; key?: unknown };
    if (rec.kind === 'upload_webp' && typeof rec.key === 'string' && rec.key.includes('/')) {
      const last = rec.key.split('/').pop();
      if (last != null && last.length > 0) return last;
    }
  }
  return null;
}

function AssetPickCard({
  asset,
  onPick,
}: Readonly<{
  asset: AssetResponse;
  onPick: (id: number) => void;
}>) {
  const title = asset.title?.trim() ? asset.title : asset.originalName;
  const [previewTier, setPreviewTier] = useState<'rendition' | 'original' | 'failed'>('rendition');
  const webpVariant = uploadWebpVariantFromTechnical(asset);
  const webpThumbUrl =
    webpVariant == null
      ? null
      : `/api/admin/assets/${asset.id}/renditions/${encodeURIComponent(webpVariant)}`;

  useEffect(() => {
    setPreviewTier('rendition');
  }, [asset.id]);

  return (
    <button
      type="button"
      className="w-full rounded-lg border border-border bg-card p-2 text-left  transition hover:border-muted-foreground/50 hover:"
      onClick={() => {
        onPick(asset.id);
      }}
    >
      <div className="relative overflow-hidden rounded-md bg-muted">
        {previewTier === 'rendition' || previewTier === 'original' ? (
          // eslint-disable-next-line @next/next/no-img-element -- 세션 프록시 URL, next/image 도메인 설정 불필요
          <img
            src={
              previewTier === 'rendition' && webpThumbUrl != null
                ? webpThumbUrl
                : `/api/admin/assets/${asset.id}/original`
            }
            alt={asset.altText ?? title}
            className="h-28 w-full object-cover"
            loading="lazy"
            onError={() => {
              if (previewTier === 'rendition') {
                setPreviewTier('original');
              } else if (previewTier === 'original') {
                setPreviewTier('failed');
              }
            }}
          />
        ) : (
          <div className="flex h-28 items-center justify-center text-xs text-muted-foreground">미리보기 없음</div>
        )}
      </div>
      <p className="mt-2 truncate text-xs font-medium text-foreground" title={title}>
        {title}
      </p>
      <p
        className="truncate text-[11px] text-muted-foreground"
        title={`ID ${asset.id} · ${formatBytes(asset.fileSize)}`}
      >
        ID {asset.id} · {formatBytes(asset.fileSize)}
      </p>
    </button>
  );
}

function StudioImageAssetPickerModal({
  open,
  onClose,
  onSelect,
}: Readonly<{
  open: boolean;
  onClose: () => void;
  onSelect: (id: number) => void;
}>) {
  const [q, setQ] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [page, setPage] = useState(0);
  const [items, setItems] = useState<readonly AssetResponse[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    const t = globalThis.setTimeout(() => {
      setDebouncedQ(q);
    }, 300);
    return () => globalThis.clearTimeout(t);
  }, [q]);

  useEffect(() => {
    setPage(0);
  }, [debouncedQ]);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / PAGE_SIZE) || 1), [total]);

  useEffect(() => {
    if (total === 0) {
      return;
    }
    const maxPage = totalPages - 1;
    if (page > maxPage) {
      setPage(maxPage);
    }
  }, [total, totalPages, page]);

  useEffect(() => {
    if (!open) {
      return;
    }
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    const run = async () => {
      try {
        const result = await getAssetsList({
          page,
          size: PAGE_SIZE,
          fileType: 'IMAGES',
          q: debouncedQ.trim().length > 0 ? debouncedQ.trim() : undefined,
          sortBy: 'UPLOADED_DATE',
          sortDir: 'DESC',
        });
        if (cancelled) {
          return;
        }
        setItems(result.items);
        setTotal(result.total);
      } catch (e) {
        if (cancelled) {
          return;
        }
        const msg = e instanceof Error ? e.message : '자산 목록을 불러오지 못했습니다.';
        setLoadError(msg);
        setItems([]);
        setTotal(0);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };
    void run();
    return () => {
      cancelled = true;
    };
  }, [open, page, debouncedQ]);

  useEffect(() => {
    if (!open) {
      setQ('');
      setDebouncedQ('');
      setPage(0);
      setItems([]);
      setTotal(0);
      setLoadError(null);
    }
  }, [open]);

  const pageClamped = Math.min(page, totalPages - 1);
  const emptyHint =
    debouncedQ.trim().length > 0 ? '검색 결과가 없습니다.' : '등록된 이미지 자산이 없습니다.';

  let mainBody: ReactNode;
  if (loading) {
    mainBody = <p className="py-12 text-center text-sm text-muted-foreground">불러오는 중…</p>;
  } else if (loadError != null) {
    mainBody = <p className="py-12 text-center text-sm text-red-600">{loadError}</p>;
  } else if (items.length === 0) {
    mainBody = <p className="py-12 text-center text-sm text-muted-foreground">{emptyHint}</p>;
  } else {
    mainBody = (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {items.map((a) => (
          <AssetPickCard
            key={a.id}
            asset={a}
            onPick={(id) => {
              onSelect(id);
            }}
          />
        ))}
      </div>
    );
  }

  return (
    <ModalShell
      open={open}
      onClose={onClose}
      ariaLabelledBy="studio-image-asset-picker-title"
      innerClassName="flex max-h-[min(90dvh,720px)] w-full max-w-4xl flex-col overflow-hidden rounded-lg border border-border bg-card shadow-xl"
    >
      <div className="flex shrink-0 flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="studio-image-asset-picker-title" className="text-base font-semibold text-foreground">
            이미지 자산 선택
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">자산 관리에 등록된 이미지 중에서 고릅니다.</p>
        </div>
        <div className="w-full min-w-0 sm:max-w-xs">
          <Input
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
            }}
            placeholder="제목·파일명 검색"
            aria-label="자산 검색"
          />
        </div>
      </div>

      <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain scroll-pb-8 p-4 pb-8">{mainBody}</div>

      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-border bg-card px-4 py-3">
        <p className="text-xs text-muted-foreground">
          {total > 0 ? (
            <>
              총 {total}건 · {pageClamped + 1} / {totalPages}페이지
            </>
          ) : (
            '—'
          )}
        </p>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pageClamped <= 0 || loading}
            onClick={() => {
              setPage((p) => Math.max(0, p - 1));
            }}
          >
            <IconChevronLeft />
            이전
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pageClamped >= totalPages - 1 || loading || total === 0}
            onClick={() => {
              setPage((p) => p + 1);
            }}
          >
            <IconChevronRight />
            다음
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            <IconX />
            취소
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}

export function StudioImageAssetPickerProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const resolveRef = useRef<((id: number | null) => void) | null>(null);

  const pickImageAsset = useCallback(() => {
    return new Promise<number | null>((resolve) => {
      resolveRef.current = resolve;
      setPickerOpen(true);
    });
  }, []);

  const finish = useCallback((id: number | null) => {
    const fn = resolveRef.current;
    resolveRef.current = null;
    setPickerOpen(false);
    fn?.(id);
  }, []);

  const contextValue = useMemo(
    () => ({
      pickImageAsset,
    }),
    [pickImageAsset],
  );

  return (
    <StudioImageAssetPickerContext.Provider value={contextValue}>
      {children}
      <StudioImageAssetPickerModal
        open={pickerOpen}
        onClose={() => {
          finish(null);
        }}
        onSelect={(id) => {
          finish(id);
        }}
      />
    </StudioImageAssetPickerContext.Provider>
  );
}
