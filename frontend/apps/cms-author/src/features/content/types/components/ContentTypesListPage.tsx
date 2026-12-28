'use client';

import { type ReactNode, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { useSystemAdminHeaderSetActions } from '@/features/admin-layout/context/SystemAdminHeaderActionsContext';
import { ContentTypePreviewModal } from '@/features/content/types/components/ContentTypePreviewModal';
import type { ContentTypesSummary } from '@/features/content/types/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconCopy,
  IconEye,
  IconGrid,
  IconNodes,
  IconPencil,
  IconPlus,
  IconRotateCcw,
  IconSearch,
  IconTrash,
} from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { apiFetchJson } from '@sunset/api-common';
import {
  Button,
  Card,
  CardContent,
  cn,
  EmptyState,
  ErrorState,
  formatDateTimeDisplay,
  Input,
  LoadingState,
  Select,
} from '@sunset/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

type StatusFilterTab = 'all' | 'ACTIVE' | 'INACTIVE' | 'DRAFT';

type SortOption = 'updatedAt-desc' | 'name-asc';

const STATUS_TABS: ReadonlyArray<{ key: StatusFilterTab; label: string }> = [
  { key: 'all', label: '전체' },
  { key: 'ACTIVE', label: '활성' },
  { key: 'INACTIVE', label: '비활성' },
  { key: 'DRAFT', label: '초안' },
];

function toStatusLabel(status: string): string {
  if (status === 'ACTIVE') return '활성';
  if (status === 'INACTIVE') return '비활성';
  if (status === 'DRAFT') return '초안';
  return status;
}

function statusBadgeClassName(status: string): string {
  if (status === 'ACTIVE')
    return 'bg-blue-50 text-blue-700 ring-1 ring-blue-200/70';
  if (status === 'INACTIVE')
    return 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/70';
  if (status === 'DRAFT')
    return 'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70';
  return 'bg-slate-100 text-slate-700 ring-1 ring-slate-200/70';
}

/** 목록 카드 칩 왼쪽 글리프(참고 UI의 텍스트형 T 등) */
function blockTypeListChipGlyph(blockType: string): string {
  const key = blockType.toUpperCase();
  switch (key) {
    case 'HEADING':
    case 'RICH_TEXT':
    case 'QUOTE':
    case 'PARAGRAPH':
      return 'T';
    case 'IMAGE':
      return 'I';
    case 'VIDEO':
      return 'V';
    case 'EMBED':
      return 'E';
    case 'LIST':
    case 'TABLE':
      return 'L';
    default:
      return key.length > 0 ? key.charAt(0) : 'B';
  }
}

function ContentTypeCardMainSection({
  row,
}: Readonly<{ row: ContentTypesSummary }>) {
  const types = row.blockTypes ?? [];
  const blockTotal = row.blockCount ?? types.length;
  const overflow =
    row.blockCount != null && types.length < row.blockCount
      ? row.blockCount - types.length
      : 0;
  const showEmptyHint =
    types.length === 0 && (row.blockCount == null || row.blockCount === 0);

  return (
    <div className="mt-3 min-h-0 space-y-3">
      <div className="min-w-0">
        <p className="text-base font-bold leading-snug tracking-tight text-slate-900">
          {row.name}
        </p>
        <p
          className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-slate-600"
          title={
            row.description != null && row.description.trim().length > 0
              ? row.description
              : undefined
          }
        >
          {row.description != null && row.description.trim().length > 0
            ? row.description
            : '설명이 없습니다.'}
        </p>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            <IconNodes
              className="h-3.5 w-3.5 shrink-0 text-slate-400"
              aria-hidden
            />
            <span className="text-xs font-medium text-slate-500">
              블록 구성
            </span>
          </div>
          <span className="shrink-0 text-xs tabular-nums text-slate-500">
            {blockTotal.toLocaleString('ko-KR')}개
          </span>
        </div>
        <div className="flex flex-wrap gap-2">
          {types.map((t) => (
            <span
              key={t}
              className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <span
                className="select-none text-[11px] font-semibold leading-none text-slate-400"
                aria-hidden
              >
                {blockTypeListChipGlyph(t)}
              </span>
              <span className="max-w-[12rem] truncate" title={t}>{t}</span>
            </span>
          ))}
          {overflow > 0 ? (
            <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1.5 text-xs font-medium tabular-nums text-slate-600">
              + {overflow}
            </span>
          ) : null}
          {showEmptyHint ? (
            <span className="text-xs text-slate-400">
              구성된 블록이 없습니다.
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

type ContentTypeCardProps = Readonly<{
  row: ContentTypesSummary;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  deletePending: boolean;
  onOpenPreview: (id: number) => void;
  onCopyAsNewType: (row: ContentTypesSummary) => void;
  onTrashClick: (row: ContentTypesSummary) => void;
}>;

function ContentTypeCard({
  row,
  canCreate,
  canUpdate,
  canDelete,
  deletePending,
  onOpenPreview,
  onCopyAsNewType,
  onTrashClick,
}: ContentTypeCardProps) {
  return (
    <Card className="group overflow-hidden border-slate-200/90 bg-white shadow-sm transition-shadow hover:shadow-md">
      <CardContent className="flex h-full flex-col p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div
              className={cn(
                'flex size-10 items-center justify-center rounded-xl',
                row.status === 'DRAFT' &&
                  'bg-amber-50 text-amber-700 ring-1 ring-amber-200/70',
                row.status === 'ACTIVE' &&
                  'bg-blue-50 text-blue-700 ring-1 ring-blue-200/70',
                row.status === 'INACTIVE' &&
                  'bg-slate-50 text-slate-600 ring-1 ring-slate-200',
                !['ACTIVE', 'INACTIVE', 'DRAFT'].includes(row.status) &&
                  'bg-slate-50 text-slate-700 ring-1 ring-slate-200',
              )}
            >
              <IconGrid className="h-5 w-5" aria-hidden />
            </div>
          </div>
          <div className="flex items-center gap-1 text-slate-600">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 w-8 p-0"
              aria-label="미리보기"
              onClick={() => onOpenPreview(row.id)}
            >
              <IconEye className="h-4 w-4" aria-hidden />
            </Button>
            {canCreate ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0"
                aria-label="블록 구성 복사하여 새 유형으로 만들기"
                title="블록만 복사 (이름·설명은 새로 입력)"
                onClick={() => onCopyAsNewType(row)}
              >
                <IconCopy className="h-4 w-4" aria-hidden />
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
            {row.linkedContentCount}건 템플릿 기반으로 제작됨
          </span>
          <span
            className={cn(
              'rounded-full px-2.5 py-1 text-xs font-medium',
              statusBadgeClassName(row.status),
            )}
          >
            {toStatusLabel(row.status)}
          </span>
        </div>

        <ContentTypeCardMainSection row={row} />

        <div className="mt-4 flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
          <span className="inline-flex min-w-0 items-center gap-1.5 text-xs text-slate-400">
            <IconRotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <time className="tabular-nums" dateTime={row.updatedAt}>
              {formatDateTimeDisplay(row.updatedAt, {
                empty: '—',
                invalid: 'raw',
              })}
            </time>
          </span>
          <div className="flex shrink-0 items-center gap-0.5">
            {canUpdate ? (
              <Button
                asChild
                variant="ghost"
                size="sm"
                className="h-8 w-8 p-0 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <Link href={`/admin/content/types/${row.id}`} aria-label="편집">
                  <IconPencil className="h-4 w-4" aria-hidden />
                </Link>
              </Button>
            ) : null}
            {canDelete ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className={cn(
                  'h-8 w-8 p-0',
                  row.status === 'DRAFT'
                    ? 'text-slate-400 hover:bg-slate-100 hover:text-red-600'
                    : 'cursor-not-allowed text-slate-300 opacity-45 hover:bg-transparent hover:text-slate-300',
                )}
                disabled={row.status !== 'DRAFT' || deletePending}
                aria-label={
                  row.status === 'DRAFT'
                    ? '유형 영구 삭제'
                    : '유형 삭제(초안에서만 사용 가능)'
                }
                title={
                  row.status === 'DRAFT'
                    ? undefined
                    : '초안 상태의 유형만 삭제할 수 있습니다. 비활성화는 편집 화면에서 변경하세요.'
                }
                onClick={() => onTrashClick(row)}
              >
                <IconTrash className="h-4 w-4" aria-hidden />
              </Button>
            ) : null}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function ContentTypesListPage() {
  const router = useRouter();
  const { push: toast } = useToast();
  const queryClient = useQueryClient();
  const setHeaderActions = useSystemAdminHeaderSetActions();
  const { session: rbacSession } = useRbacSession();
  /** POST `/api/admin/content/types` — 유형 신규 등록·블록 복제 등 */
  const canCreate = canPermission(rbacSession, 'CONTENT_TEMPLATE', 'CREATE');
  /** PUT `/api/admin/content/types/{id}` — 유형 수정 저장 */
  const canUpdate = canPermission(rbacSession, 'CONTENT_TEMPLATE', 'UPDATE');
  const canDelete = canPermission(rbacSession, 'CONTENT_TEMPLATE', 'DELETE');

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [statusTab, setStatusTab] = useState<StatusFilterTab>('all');
  const [sortBy, setSortBy] = useState<SortOption>('updatedAt-desc');
  const [previewTypeId, setPreviewTypeId] = useState<number | null>(null);

  useEffect(() => {
    const t = globalThis.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 300);
    return () => globalThis.clearTimeout(t);
  }, [searchQuery]);

  useEffect(() => {
    if (!canCreate) {
      setHeaderActions(null);
      return;
    }
    setHeaderActions(
      <Button asChild>
        <Link href="/admin/content/types/new">
          <IconPlus className="mr-1 h-4 w-4" />
          콘텐츠 유형 추가
        </Link>
      </Button>,
    );
    return () => setHeaderActions(null);
  }, [canCreate, setHeaderActions]);

  const queryParams = useMemo(() => {
    const p = new URLSearchParams();
    p.set('activeOnly', 'false');
    if (debouncedQuery.length > 0) {
      p.set('q', debouncedQuery);
    }
    if (statusTab !== 'all') {
      p.set('status', statusTab);
    }
    p.set('sort', sortBy);
    return p.toString();
  }, [debouncedQuery, statusTab, sortBy]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['content-types', queryParams],
    queryFn: async () => {
      const res = await apiFetchJson<ContentTypesSummary[]>(
        `/api/admin/content/types?${queryParams}`,
      );
      if (!res.success) {
        throw new Error(res.message ?? '목록을 불러오지 못했습니다.');
      }
      return res.data ?? [];
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiFetchJson<null>(`/api/admin/content/types/${id}`, {
        method: 'DELETE',
      });
      if (!res.success) {
        throw new Error(res.message ?? '삭제에 실패했습니다.');
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['content-types'] });
      toast({ title: '콘텐츠 유형이 삭제되었습니다.', variant: 'success' });
    },
    onError: (e: Error) => {
      toast({ title: e.message, variant: 'destructive' });
    },
  });

  const onTrashClick = async (row: ContentTypesSummary) => {
    if (!canDelete) {
      return;
    }
    if (row.status !== 'DRAFT') {
      return;
    }
    const ok = await confirmAction(
      `「${row.name}」 유형을 삭제할까요?\n초안 유형은 영구 삭제되며 복구할 수 없습니다.\n이미 연결된 콘텐츠가 있으면 해당 콘텐츠의 유형 참조만 해제됩니다.`,
    );
    if (!ok) return;
    deleteMutation.mutate(row.id);
  };

  const onCopyAsNewType = async (row: ContentTypesSummary) => {
    if (!canCreate) {
      return;
    }
    const ok = await confirmAction(
      `「${row.name}」 유형의 블록 구성만 복사해 새 유형으로 만들까요?\n이름·설명·상태는 새로 입력합니다.`,
    );
    if (!ok) return;
    router.push(`/admin/content/types/new?duplicateFrom=${row.id}`);
  };

  if (error instanceof Error) {
    return (
      <div className="rounded-2xl border border-slate-200/90 bg-white shadow-sm">
        <ErrorState
          title="콘텐츠 유형 목록을 불러오지 못했습니다."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const emptyStateWrap = (message: string, action?: ReactNode) => (
    <div className="flex min-h-[12rem] w-full items-center justify-center">
      <EmptyState
        title={message}
        description="콘텐츠 유형을 만들면 작성 화면에서 블록 구성을 재사용할 수 있습니다."
        action={action}
      />
    </div>
  );

  const rows = data ?? [];
  const listBody = (() => {
    if (isLoading) {
      return (
        <div className="flex min-h-[12rem] w-full items-center justify-center">
          <LoadingState title="콘텐츠 유형을 불러오는 중…" />
        </div>
      );
    }
    if (
      rows.length === 0 &&
      debouncedQuery.length === 0 &&
      statusTab === 'all'
    ) {
      return emptyStateWrap(
        '등록된 유형이 없습니다.',
        canCreate ? (
          <Button asChild size="sm">
            <Link href="/admin/content/types/new">콘텐츠 유형 추가</Link>
          </Button>
        ) : null,
      );
    }
    if (rows.length === 0) {
      return emptyStateWrap(
        '검색·필터 조건에 맞는 콘텐츠 유형이 없습니다.',
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setSearchQuery('');
            setStatusTab('all');
          }}
        >
          검색 초기화
        </Button>,
      );
    }
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rows.map((row) => (
          <ContentTypeCard
            key={row.id}
            row={row}
            canCreate={canCreate}
            canUpdate={canUpdate}
            canDelete={canDelete}
            deletePending={deleteMutation.isPending}
            onOpenPreview={(id) => setPreviewTypeId(id)}
            onCopyAsNewType={onCopyAsNewType}
            onTrashClick={onTrashClick}
          />
        ))}
      </div>
    );
  })();

  return (
    <div className="flex w-full min-w-0 flex-col gap-4">
      <ContentTypePreviewModal
        open={previewTypeId != null}
        contentTypeId={previewTypeId}
        onClose={() => setPreviewTypeId(null)}
      />
      <Card className="shrink-0 border-slate-200/90 bg-white shadow-sm ring-1 ring-slate-900/[0.04]">
        <CardContent className="p-3 sm:p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative min-w-0 flex-1 sm:min-w-[14rem] sm:max-w-md">
              <IconSearch
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden
              />
              <Input
                type="search"
                className="h-10 border-slate-200 bg-white pl-9"
                placeholder="유형 이름 또는 설명으로 검색…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoComplete="off"
                aria-label="콘텐츠 유형 검색"
              />
            </div>
            <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:ml-auto sm:w-auto sm:shrink-0">
              <div
                className="inline-flex flex-wrap justify-end rounded-lg border border-slate-200 bg-slate-50/80 p-0.5"
                role="tablist"
                aria-label="상태 필터"
              >
                {STATUS_TABS.map(({ key, label }) => {
                  const active = statusTab === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      className={cn(
                        'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                        active
                          ? 'bg-white text-blue-700 shadow-sm ring-1 ring-slate-200/80'
                          : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900',
                      )}
                      onClick={() => setStatusTab(key)}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
              <div
                className="hidden h-8 w-px shrink-0 bg-slate-200 sm:block"
                aria-hidden
              />
              <div className="flex shrink-0 items-center gap-2">
                <label htmlFor="content-types-sort" className="sr-only">
                  정렬
                </label>
                <Select
                  id="content-types-sort"
                  className="h-10 min-w-[10rem] rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 shadow-sm outline-none focus:ring-2 focus:ring-slate-300"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                >
                  <option value="updatedAt-desc">최신 수정순</option>
                  <option value="name-asc">이름순</option>
                </Select>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card
        className={cn(
          'border-slate-200/90 bg-white shadow-sm ring-1 ring-slate-900/[0.04]',
        )}
      >
        <CardContent className="p-4">
          {isLoading ? null : (
            <p className="mb-3 text-sm text-slate-600" aria-live="polite">
              총{' '}
              <span className="font-semibold text-slate-800">
                {rows.length}
              </span>
              건
            </p>
          )}
          {listBody}
        </CardContent>
      </Card>
    </div>
  );
}
