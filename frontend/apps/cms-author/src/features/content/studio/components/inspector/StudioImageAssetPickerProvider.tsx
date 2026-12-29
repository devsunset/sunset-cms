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

import {
  type StudioAssetKind,
  StudioImageAssetPickerContext,
  type StudioPickedAsset,
} from '@sunset/cms-blocks';
import { Button, Input } from '@sunset/ui';

const PAGE_SIZE = 12;

const KIND_CONFIG: Readonly<
  Record<
    StudioAssetKind,
    Readonly<{ title: string; description: string; emptyHint: string; fileType?: 'IMAGES' | 'VIDEOS' }>
  >
> = {
  image: {
    title: '이미지 자산 선택',
    description: '자산 관리에 등록된 이미지 중에서 고릅니다.',
    emptyHint: '등록된 이미지 자산이 없습니다.',
    fileType: 'IMAGES',
  },
  video: {
    title: '동영상 자산 선택',
    description: '자산 관리에 등록된 동영상 파일 중에서 고릅니다.',
    emptyHint: '등록된 동영상 자산이 없습니다.',
    fileType: 'VIDEOS',
  },
  // 파일 다운로드는 문서·압축 파일 등 종류가 다양해 파일 유형으로 거르지 않는다.
  file: {
    title: '파일 자산 선택',
    description: '자산 관리에 등록된 파일 중에서 고릅니다. 검색으로 좁혀 보세요.',
    emptyHint: '등록된 파일 자산이 없습니다.',
  },
};

/**
 * 자산 fileKey(`{group}/{storageUuid}/v1/{파일명}`)에서 공개 경로를 만든다.
 * 공개 앱 `/assets/[storageUuid]/[resource]`와 시드 데이터가 쓰는 규칙과 동일하다.
 */
export function assetPublishUrl(fileKey: string): string | null {
  const segments = fileKey.replaceAll('\\', '/').split('/').filter((seg) => seg.length > 0);
  const uuid = segments.find((seg) => /^[a-f0-9]{32}$/i.test(seg))?.toLowerCase();
  const fileName = segments.at(-1);
  if (uuid == null || fileName == null || fileName === uuid) return null;
  return `/assets/${uuid}/${encodeURIComponent(fileName)}`;
}

function toPickedAsset(asset: AssetResponse): StudioPickedAsset | null {
  const publishUrl = assetPublishUrl(asset.fileKey);
  if (publishUrl == null) return null;
  return {
    id: asset.id,
    publishUrl,
    name: asset.title?.trim() ? asset.title.trim() : asset.originalName,
    altText: asset.altText ?? '',
  };
}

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
  onPick: (asset: AssetResponse) => void;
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
        onPick(asset);
      }}
    >
      <div className="relative overflow-hidden rounded-md bg-muted">
        {asset.mimeType.startsWith('image/') &&
        (previewTier === 'rendition' || previewTier === 'original') ? (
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
          <div className="flex h-28 items-center justify-center px-2 text-center text-xs text-muted-foreground">
            {asset.mimeType.startsWith('image/') ? '미리보기 없음' : asset.mimeType}
          </div>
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
  kind,
  onClose,
  onSelect,
}: Readonly<{
  open: boolean;
  kind: StudioAssetKind;
  onClose: () => void;
  onSelect: (picked: StudioPickedAsset) => void;
}>) {
  // eslint-disable-next-line security/detect-object-injection -- kind는 고정 유니온 타입이다.
  const kindConfig = KIND_CONFIG[kind];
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
          fileType: kindConfig.fileType,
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
  }, [open, page, debouncedQ, kindConfig.fileType]);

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
  const emptyHint = debouncedQ.trim().length > 0 ? '검색 결과가 없습니다.' : kindConfig.emptyHint;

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
            onPick={(asset) => {
              const picked = toPickedAsset(asset);
              if (picked == null) {
                setLoadError('선택한 자산의 공개 경로를 만들 수 없습니다. 자산 관리에서 파일 상태를 확인하세요.');
                return;
              }
              onSelect(picked);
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
            {kindConfig.title}
          </h2>
          <p className="mt-0.5 text-xs text-muted-foreground">{kindConfig.description}</p>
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
  const [pickerKind, setPickerKind] = useState<StudioAssetKind | null>(null);
  const resolveRef = useRef<((picked: StudioPickedAsset | null) => void) | null>(null);

  const pickAsset = useCallback((kind: StudioAssetKind) => {
    return new Promise<StudioPickedAsset | null>((resolve) => {
      resolveRef.current = resolve;
      setPickerKind(kind);
    });
  }, []);

  const pickImageAsset = useCallback(async () => {
    const picked = await pickAsset('image');
    return picked?.id ?? null;
  }, [pickAsset]);

  const finish = useCallback((picked: StudioPickedAsset | null) => {
    const fn = resolveRef.current;
    resolveRef.current = null;
    setPickerKind(null);
    fn?.(picked);
  }, []);

  const contextValue = useMemo(
    () => ({
      pickImageAsset,
      pickAsset,
    }),
    [pickImageAsset, pickAsset],
  );

  return (
    <StudioImageAssetPickerContext.Provider value={contextValue}>
      {children}
      <StudioImageAssetPickerModal
        open={pickerKind != null}
        kind={pickerKind ?? 'image'}
        onClose={() => {
          finish(null);
        }}
        onSelect={(picked) => {
          finish(picked);
        }}
      />
    </StudioImageAssetPickerContext.Provider>
  );
}
