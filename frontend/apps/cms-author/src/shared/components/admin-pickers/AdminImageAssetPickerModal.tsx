'use client';

import { useCallback, useEffect, useState } from 'react';

import { getAssetsList } from '@/features/assets/asset/services/assets';
import type { AssetResponse } from '@/features/assets/asset/types/asset';
import { AdminScrollableModalCard } from '@/shared/components/AdminScrollableModalCard';
import { TextField } from '@/shared/components/FilterControls';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconChevronLeft, IconChevronRight, IconSearch } from '@/shared/components/UiIcons';
import { ADMIN_FORM_CONTROL_HEIGHT_CLASS } from '@/shared/lib/admin-form-control-height';
import { assetPublishUrl } from '@/shared/lib/asset-publish-url';
import type { SearchResultResponse } from '@/shared/types/search-result-response';

import { Button } from '@sunset/ui';

const MAX_QUERY_LEN = 200;

function assetOriginalProxyUrl(assetId: number): string {
  return `/api/admin/assets/${assetId}/original`;
}

type AdminImageAssetPickerModalProps = Readonly<{
  open: boolean;
  onClose: () => void;
  /** Author BFF 프록시 URL 등 저장에 쓰는 문자열 */
  onPick: (imageUrl: string) => void;
  /**
   * 저장 URL 형식. `author-proxy`(기본)는 Author 화면 전용 프록시 경로,
   * `publish`는 공개 화면에서 그대로 열리는 `/assets/{uuid}/{파일}` 경로다.
   * 공개 사이트에 노출되는 값(히어로 이미지 등)은 publish로 저장해야 한다.
   */
  urlMode?: 'author-proxy' | 'publish';
}>;

export function AdminImageAssetPickerModal({ open, onClose, onPick, urlMode = 'author-proxy' }: AdminImageAssetPickerModalProps) {
  const [q, setQ] = useState('');
  const [activeSearchQuery, setActiveSearchQuery] = useState('');
  const [page, setPage] = useState(0);
  const [result, setResult] = useState<SearchResultResponse<AssetResponse> | null>(null);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [hint, setHint] = useState('');

  const fetchPage = useCallback(async (targetPage: number, keyword: string) => {
    const trimmed = keyword.trim();
    if (trimmed.length === 0) {
      return;
    }
    setLoading(true);
    try {
      const data = await getAssetsList({
        page: targetPage,
        size: 12,
        fileType: 'IMAGES',
        q: trimmed,
      });
      setResult(data);
      setHasSearched(true);
    } catch {
      setResult({ total: 0, page: 0, size: 12, items: [] });
      setHasSearched(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }
    setQ('');
    setActiveSearchQuery('');
    setPage(0);
    setResult(null);
    setHasSearched(false);
    setHint('');
  }, [open]);

  const runSearch = useCallback(() => {
    const trimmed = q.trim();
    if (trimmed.length === 0) {
      setHint('파일명 또는 제목을 입력한 뒤 검색해 주세요.');
      return;
    }
    if (trimmed.length > MAX_QUERY_LEN) {
      setHint(`검색어는 ${MAX_QUERY_LEN}자 이하로 입력해 주세요.`);
      return;
    }
    setHint('');
    setActiveSearchQuery(trimmed);
    setPage(0);
    void fetchPage(0, trimmed);
  }, [fetchPage, q]);

  const assetBody = (() => {
    if (loading) {
      return <p className="p-4 text-sm text-slate-500">불러오는 중…</p>;
    }
    if (!hasSearched) {
      return <p className="p-4 text-sm text-slate-500">검색어를 입력하고 검색을 누르면 목록이 표시됩니다.</p>;
    }
    if (result == null || result.items.length === 0) {
      return <p className="p-4 text-sm text-slate-500">일치하는 이미지 자산이 없습니다. 다른 검색어로 시도해 보세요.</p>;
    }
    return (
      <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {result.items.map((a) => (
          <li key={a.id} className="flex items-center gap-3 rounded-lg border border-slate-100 p-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- Author 내부 프록시 썸네일 */}
            <img
              src={assetOriginalProxyUrl(a.id)}
              alt=""
              className="h-14 w-14 shrink-0 rounded border border-slate-200 object-cover"
            />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-slate-900" title={a.title || a.originalName}>{a.title || a.originalName}</div>
              <div className="truncate text-xs text-slate-500" title={a.mimeType}>{a.mimeType}</div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="mt-1 inline-flex items-center gap-1"
                onClick={() => {
                  if (urlMode === 'publish') {
                    const publishUrl = assetPublishUrl(a.fileKey);
                    if (publishUrl == null) {
                      setHint('이 자산은 공개 경로를 만들 수 없어 선택할 수 없습니다. 다른 자산을 골라 주세요.');
                      return;
                    }
                    onPick(publishUrl);
                  } else {
                    onPick(assetOriginalProxyUrl(a.id));
                  }
                  onClose();
                }}
              >
                선택
              </Button>
            </div>
          </li>
        ))}
      </ul>
    );
  })();

  const showPager = hasSearched && result != null && result.total > result.size && activeSearchQuery.length > 0;

  return (
    <ModalShell open={open} onClose={onClose} innerClassName="w-[min(100vw-2rem,44rem)] max-w-[calc(100vw-2rem)]">
      <AdminScrollableModalCard title="이미지 자산 선택" onClose={onClose} maxHeightClassName="max-h-[min(88dvh,40rem)]">
        <p className="mb-2 text-xs leading-snug text-slate-500">
          전체 자산을 불러오지 않습니다. <strong>파일명·제목</strong> 검색어를 입력한 뒤 조회하세요.
        </p>
        <form
          className="flex flex-col gap-2 sm:flex-row sm:items-end"
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
        >
          <div className="min-w-0 flex-1">
            <TextField
              label="검색"
              value={q}
              onChange={setQ}
              placeholder="파일명·제목"
              labelSpanClassName="text-xs"
              inputClassName={ADMIN_FORM_CONTROL_HEIGHT_CLASS}
              autoComplete="off"
            />
          </div>
          <Button
            type="submit"
            size="sm"
            variant="outline"
            className="inline-flex shrink-0 items-center gap-1.5"
            disabled={loading}
          >
            <IconSearch className="h-4 w-4" />
            검색
          </Button>
        </form>
        {hint.length > 0 ? <p className="mt-2 text-xs text-amber-700">{hint}</p> : null}
        <div className="mt-3">{assetBody}</div>
        {showPager ? (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span>
              {result.page + 1} / {Math.max(1, Math.ceil(result.total / result.size))} 페이지 · 총 {result.total}건
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="inline-flex items-center gap-1"
                disabled={page <= 0 || loading}
                onClick={() => {
                  const nextPage = Math.max(0, page - 1);
                  setPage(nextPage);
                  void fetchPage(nextPage, activeSearchQuery);
                }}
              >
                <IconChevronLeft className="h-4 w-4" />
                이전
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                className="inline-flex items-center gap-1"
                disabled={loading || (page + 1) * result.size >= result.total}
                onClick={() => {
                  const nextPage = page + 1;
                  setPage(nextPage);
                  void fetchPage(nextPage, activeSearchQuery);
                }}
              >
                다음
                <IconChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : null}
      </AdminScrollableModalCard>
    </ModalShell>
  );
}
