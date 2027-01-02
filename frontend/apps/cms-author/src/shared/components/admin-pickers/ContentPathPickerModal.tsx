'use client';

import { useCallback, useEffect, useState } from 'react';

import { appendContentListFilterParams, emptyContentListFilters } from '@/features/content/content/lib/content-list-query-params';
import { buildPublicContentPathPreview } from '@/features/content/content/lib/public-content-path';
import type { ContentResponse } from '@/features/content/types/types/content';
import { AdminScrollableModalCard } from '@/shared/components/AdminScrollableModalCard';
import { TextField } from '@/shared/components/FilterControls';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconCheck, IconSearch } from '@/shared/components/UiIcons';
import { ADMIN_FORM_CONTROL_HEIGHT_CLASS } from '@/shared/lib/admin-form-control-height';
import type { SearchResultResponse } from '@/shared/types/search-result-response';

import { apiFetchJson } from '@sunset/api-common';
import { Button } from '@sunset/ui';

const MAX_QUERY_LEN = 200;

async function fetchContentsSearchPage(keyword: string): Promise<readonly ContentResponse[]> {
  const qp = new URLSearchParams();
  qp.set('page', '0');
  qp.set('size', '30');
  const filters = { ...emptyContentListFilters(), q: keyword };
  appendContentListFilterParams(qp, filters);
  const res = await apiFetchJson<SearchResultResponse<ContentResponse>>(`/api/admin/content/contents?${qp.toString()}`, {
    credentials: 'same-origin',
  });
  if (!res.success || res.data == null) {
    return [];
  }
  return res.data.items ?? [];
}

type PickedResponse = Readonly<{
  id: number;
  path: string;
  title: string;
}>;

type ContentPathPickerModalProps = Readonly<{
  open: boolean;
  onClose: () => void;
  /** 공개 URL 경로(슬러그 기준)를 반영할 때 호출 */
  onPick: (publicPath: string) => void;
}>;

export function ContentPathPickerModal({ open, onClose, onPick }: ContentPathPickerModalProps) {
  const [searchKeyword, setSearchKeyword] = useState('');
  const [rows, setRows] = useState<readonly ContentResponse[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [hint, setHint] = useState('');
  const [picked, setPicked] = useState<PickedResponse | null>(null);

  const loadRows = useCallback(async (keyword: string) => {
    setLoading(true);
    setHint('');
    try {
      const data = await fetchContentsSearchPage(keyword);
      setRows(data);
      setHasSearched(true);
      setPicked(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }
    setSearchKeyword('');
    setRows([]);
    setHasSearched(false);
    setPicked(null);
    setHint('');
  }, [open]);

  const runSearch = useCallback(() => {
    const q = searchKeyword.trim();
    if (q.length === 0) {
      setHint('제목 또는 URL 경로 일부를 입력한 뒤 검색해 주세요.');
      return;
    }
    if (q.length > MAX_QUERY_LEN) {
      setHint(`검색어는 ${MAX_QUERY_LEN}자 이하로 입력해 주세요.`);
      return;
    }
    void loadRows(q);
  }, [loadRows, searchKeyword]);

  const listBody = (() => {
    if (loading) {
      return <p className="p-4 text-sm text-slate-500">불러오는 중…</p>;
    }
    if (!hasSearched) {
      return <p className="p-4 text-sm text-slate-500">검색어를 입력하고 검색을 누르면 목록이 표시됩니다.</p>;
    }
    if (rows.length === 0) {
      return <p className="p-4 text-sm text-slate-500">일치하는 콘텐츠가 없습니다. 다른 검색어로 시도해 보세요.</p>;
    }
    return (
      <ul className="divide-y divide-slate-100">
        {rows.map((c) => {
          const pathPreview = buildPublicContentPathPreview(c.siteNodePath, c.slug);
          const isPicked = picked != null && picked.id === c.id;
          return (
            <li key={c.id}>
              <button
                type="button"
                className={`flex w-full flex-wrap items-center justify-between gap-2 px-3 py-2 text-left text-sm transition-colors hover:bg-slate-50 ${
                  isPicked ? 'bg-accent ring-1 ring-inset ring-border' : ''
                }`}
                onClick={() =>
                  setPicked({
                    id: c.id,
                    path: pathPreview,
                    title: c.title,
                  })
                }
              >
                <div className="min-w-0 flex-1">
                  <div className="font-medium text-slate-900">{c.title}</div>
                  <div className="truncate font-mono text-xs text-slate-600" title={pathPreview}>{pathPreview}</div>
                </div>
                {isPicked ? (
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-accent px-2 py-0.5 text-xs font-medium text-foreground">
                    <IconCheck className="h-3.5 w-3.5" />
                    선택됨
                  </span>
                ) : (
                  <span className="shrink-0 text-xs text-slate-400">클릭하여 선택</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
    );
  })();

  const footer = (
    <div className="flex w-full flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0 text-xs leading-snug text-slate-600">
        {picked == null ? (
          <span>목록에서 한 항목을 선택한 뒤 &quot;경로 적용&quot;을 누르세요.</span>
        ) : (
          <span>
            선택한 공개 경로:{' '}
            <span className="font-mono font-semibold text-slate-900">{picked.path}</span>
            <span className="text-slate-500"> ({picked.title})</span>
          </span>
        )}
      </div>
      <div className="flex shrink-0 flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="sm" disabled={picked == null} onClick={() => setPicked(null)}>
          선택 해제
        </Button>
        <Button
          type="button"
          size="sm"
          disabled={picked == null}
          className="inline-flex items-center gap-1.5"
          onClick={() => {
            if (picked == null) {
              return;
            }
            onPick(picked.path);
            onClose();
          }}
        >
          <IconCheck className="h-4 w-4" />
          경로 적용
        </Button>
      </div>
    </div>
  );

  return (
    <ModalShell open={open} onClose={onClose} innerClassName="w-[min(100vw-2rem,40rem)] max-w-[calc(100vw-2rem)]">
      <AdminScrollableModalCard title="콘텐츠에서 경로 선택" onClose={onClose} footer={footer} maxHeightClassName="max-h-[min(88dvh,36rem)]">
        <p className="mb-2 text-xs leading-snug text-slate-500">
          전체 목록을 불러오지 않습니다. <strong>제목</strong> 또는 <strong>공개 URL 경로</strong>(예: /menu3/test) 일부로 검색하세요.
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
              label="제목 · URL 경로 검색"
              value={searchKeyword}
              onChange={setSearchKeyword}
              placeholder="예: 공지 또는 /about/intro"
              labelSpanClassName="text-xs"
              inputClassName={ADMIN_FORM_CONTROL_HEIGHT_CLASS}
              autoComplete="off"
            />
          </div>
          <Button type="submit" size="sm" variant="outline" className="inline-flex shrink-0 items-center gap-1.5" disabled={loading}>
            <IconSearch className="h-4 w-4" />
            검색
          </Button>
        </form>
        {hint.length > 0 ? <p className="mt-2 text-xs text-amber-700">{hint}</p> : null}
        <div className="mt-3 overflow-y-auto rounded-md border border-slate-100">{listBody}</div>
      </AdminScrollableModalCard>
    </ModalShell>
  );
}
