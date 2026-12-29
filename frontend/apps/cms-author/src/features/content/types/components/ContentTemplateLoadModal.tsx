'use client';

import { type ReactNode, useEffect, useMemo, useState } from 'react';

import { ContentTypePreviewModal } from '@/features/content/types/components/ContentTypePreviewModal';
import { templateBlocksToStudioBlocks } from '@/features/content/types/lib/map-template-blocks';
import type { ContentTypesDetail, ContentTypesSummary } from '@/features/content/types/types';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconEye, IconGrid, IconGripVertical } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { apiFetchJson } from '@sunset/api-common';
import type { StudioBlock } from '@sunset/cms-blocks';
import { Button, cn, Input } from '@sunset/ui';
import { useQuery } from '@tanstack/react-query';

type ContentTemplateLoadModalProps = Readonly<{
  open: boolean;
  onClose: () => void;
  /** 캔버스에 블록이 있을 때 교체 확인에 사용 */
  currentBlockCount: number;
  onApplyBlocks: (blocks: StudioBlock[]) => void;
  /** 적용한 콘텐츠 유형 ID — 생성/저장 API의 content_type_id 와 맞추기 위해 전달 */
  onAppliedContentTypeId?: (contentTypeId: number) => void;
}>;

const SEARCH_DEBOUNCE_MS = 350;

/** 리스트 한 행 기준 높이(rem). 7행까지 보이도록 스크롤 영역 max-height 와 맞춘다. */
const TEMPLATE_LIST_ROW_HEIGHT_REM = 4.25;
const TEMPLATE_LIST_MAX_VISIBLE_ROWS = 7;

const TEMPLATE_ORDER_STORAGE_KEY = 'cms-author:content-template-load:order' as const;

function readTemplateOrderFromStorage(): number[] {
  try {
    const raw = globalThis.localStorage.getItem(TEMPLATE_ORDER_STORAGE_KEY);
    if (raw == null || raw.trim().length === 0) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0);
  } catch {
    return [];
  }
}

function writeTemplateOrderToStorage(ids: readonly number[]) {
  try {
    globalThis.localStorage.setItem(TEMPLATE_ORDER_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

function applyTemplateOrder(args: Readonly<{ items: readonly ContentTypesSummary[]; orderIds: readonly number[] }>) {
  if (args.orderIds.length === 0) {
    return [...args.items];
  }
  const byId = new Map<number, ContentTypesSummary>();
  for (const it of args.items) {
    byId.set(it.id, it);
  }
  const inOrder: ContentTypesSummary[] = [];
  const seen = new Set<number>();
  for (const id of args.orderIds) {
    const it = byId.get(id);
    if (it == null) continue;
    inOrder.push(it);
    seen.add(id);
  }
  // 저장된 순서에 없는 신규 항목(=새로 추가되었거나, 이전에 저장되지 않았던 항목)은 항상 맨 마지막으로.
  const newOnes = args.items.filter((it) => !seen.has(it.id));
  return [...inOrder, ...newOnes];
}

function SortableTemplateRow({
  row,
  enableDrag,
  busy,
  onApply,
  onPreview,
}: Readonly<{
  row: ContentTypesSummary;
  enableDrag: boolean;
  busy: boolean;
  onApply: () => void;
  onPreview: () => void;
}>) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: row.id,
    disabled: !enableDrag,
  });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const desc = row.description?.trim();
  return (
    <li
      ref={setNodeRef}
      className={cn('flex items-stretch', isDragging && 'bg-white/60')}
      style={{ ...style, minHeight: `${TEMPLATE_LIST_ROW_HEIGHT_REM}rem` }}
    >
      {enableDrag ? (
        <button
          type="button"
          className={cn(
            'flex w-10 shrink-0 items-center justify-center border-r border-slate-100 bg-slate-50/80 text-slate-500',
            'transition-colors hover:bg-white hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300',
          )}
          aria-label="순서 변경"
          title="드래그하여 순서 변경"
          {...attributes}
          {...listeners}
        >
          <IconGripVertical className="h-4 w-4" aria-hidden />
        </button>
      ) : null}

      <button
        type="button"
        disabled={busy}
        className={cn(
          'flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5 text-left transition-colors hover:bg-white disabled:cursor-wait disabled:opacity-70',
          enableDrag && 'pl-2.5',
        )}
        onClick={onApply}
      >
        <div
          className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-accent text-foreground ring-1 ring-foreground/30"
          aria-hidden
        >
          <IconGrid className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-900">{row.name}</span>
          <span
            className="mt-0.5 line-clamp-2 text-xs text-slate-600"
            title={desc != null && desc.length > 0 ? desc : undefined}
          >
            {desc != null && desc.length > 0 ? desc : '설명 없음'}
          </span>
          {busy ? <span className="mt-0.5 block text-[11px] text-slate-500">적용 중…</span> : null}
        </div>
      </button>

      <div className="flex shrink-0 items-center border-l border-slate-100 bg-slate-50/80 pr-1 pl-0.5">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-9 w-9 p-0 text-slate-600 hover:bg-white hover:text-slate-900"
          aria-label={`「${row.name}」 미리보기`}
          onClick={onPreview}
        >
          <IconEye className="h-4 w-4" aria-hidden />
        </Button>
      </div>
    </li>
  );
}

export function ContentTemplateLoadModal({
  open,
  onClose,
  currentBlockCount,
  onApplyBlocks,
  onAppliedContentTypeId,
}: ContentTemplateLoadModalProps) {
  const { push: toast } = useToast();
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [applyingTypeId, setApplyingTypeId] = useState<number | null>(null);
  const [previewTypeId, setPreviewTypeId] = useState<number | null>(null);
  const [templateOrder, setTemplateOrder] = useState<number[]>([]);

  const enableManualOrder = open && debouncedQ.length === 0;
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  useEffect(() => {
    if (!open) {
      setPreviewTypeId(null);
      return;
    }
    setSearchInput('');
    setDebouncedQ('');
    setApplyingTypeId(null);
    setPreviewTypeId(null);
  }, [open]);

  useEffect(() => {
    if (!open) {
      setTemplateOrder([]);
      return;
    }
    // 모달 오픈 시 저장된 순서 로드.
    setTemplateOrder(readTemplateOrderFromStorage());
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }
    const t = globalThis.setTimeout(() => {
      setDebouncedQ(searchInput.trim());
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      globalThis.clearTimeout(t);
    };
  }, [open, searchInput]);

  const listQuery = useQuery({
    queryKey: ['content-types', 'active-template-modal', debouncedQ],
    queryFn: async () => {
      const params = new URLSearchParams({ activeOnly: 'true', sort: 'name-asc' });
      if (debouncedQ.length > 0) {
        params.set('q', debouncedQ);
      }
      const res = await apiFetchJson<ContentTypesSummary[]>(`/api/admin/content/types?${params.toString()}`);
      if (!res.success) {
        throw new Error(res.message ?? '콘텐츠 템플릿 목록을 불러오지 못했습니다.');
      }
      return res.data ?? [];
    },
    enabled: open,
  });

  const orderedList = useMemo(() => {
    const items = listQuery.data ?? [];
    if (!enableManualOrder) {
      return items;
    }
    return applyTemplateOrder({ items, orderIds: templateOrder });
  }, [enableManualOrder, listQuery.data, templateOrder]);

  const onDragEnd = (event: DragEndEvent) => {
    if (!enableManualOrder) return;
    const { active, over } = event;
    if (over == null) return;
    if (active.id === over.id) return;
    const from = orderedList.findIndex((it) => it.id === active.id);
    const to = orderedList.findIndex((it) => it.id === over.id);
    if (from < 0 || to < 0) return;
    const next = arrayMove(orderedList, from, to);
    const nextIds = next.map((it) => it.id);
    setTemplateOrder(nextIds);
    writeTemplateOrderToStorage(nextIds);
  };

  const applyTemplate = async (row: ContentTypesSummary) => {
    if (applyingTypeId != null) {
      return;
    }
    if (currentBlockCount > 0) {
      const ok = await confirmAction(
        `캔버스를 선택한 템플릿「${row.name}」블록으로 교체할까요?`,
      );
      if (!ok) {
        return;
      }
    }
    setApplyingTypeId(row.id);
    try {
      const res = await apiFetchJson<ContentTypesDetail>(`/api/admin/content/types/${row.id}`);
      if (!res.success || res.data == null) {
        toast({
          title: '템플릿을 불러오지 못했습니다',
          description: res.message ?? '요청이 실패했습니다.',
          variant: 'destructive',
        });
        return;
      }
      const nextBlocks = templateBlocksToStudioBlocks(res.data.blocks);
      onApplyBlocks(nextBlocks);
      onAppliedContentTypeId?.(row.id);
      onClose();
    } catch (e) {
      toast({
        title: '템플릿을 불러오지 못했습니다',
        description: e instanceof Error ? e.message : '네트워크 오류',
        variant: 'destructive',
      });
    } finally {
      setApplyingTypeId(null);
    }
  };

  let listBody: ReactNode;
  if (listQuery.isPending) {
    listBody = <p className="px-2 py-6 text-center text-sm text-slate-500">불러오는 중…</p>;
  } else if (listQuery.isError) {
    listBody = (
      <p className="px-2 py-6 text-center text-sm text-red-600">
        {listQuery.error instanceof Error ? listQuery.error.message : '목록을 불러오지 못했습니다.'}
      </p>
    );
  } else if (listQuery.data.length === 0) {
    listBody = (
      <p className="px-2 py-6 text-center text-sm text-slate-500">
        {debouncedQ.length > 0 ? '검색 결과가 없습니다.' : '활성화된 콘텐츠 템플릿이 없습니다.'}
      </p>
    );
  } else {
    const listMaxHeight = `min(${TEMPLATE_LIST_MAX_VISIBLE_ROWS * TEMPLATE_LIST_ROW_HEIGHT_REM}rem, 50vh)`;
    listBody = (
      <div
        className="overflow-hidden rounded-lg border border-slate-100 bg-slate-50/80"
      >
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={orderedList.map((it) => it.id)} strategy={verticalListSortingStrategy}>
            <ul
              className="divide-y divide-slate-100 overflow-y-auto overscroll-y-contain scroll-pb-4 pb-2"
              style={{ maxHeight: listMaxHeight }}
            >
              {orderedList.map((row) => {
                const busy = applyingTypeId === row.id;
                return (
                  <SortableTemplateRow
                    key={row.id}
                    row={row}
                    enableDrag={enableManualOrder}
                    busy={busy}
                    onApply={() => {
                      void applyTemplate(row);
                    }}
                    onPreview={() => {
                      setPreviewTypeId(row.id);
                    }}
                  />
                );
              })}
            </ul>
          </SortableContext>
        </DndContext>
      </div>
    );
  }

  return (
    <>
      <ModalShell
        open={open}
        onClose={onClose}
        ariaLabelledBy="content-template-load-title"
        innerClassName="w-full max-w-lg"
      >
        <div className="max-h-[min(92dvh,56rem)] min-w-0 overflow-y-auto overscroll-contain scroll-pb-8 rounded-xl border border-slate-200 bg-white p-4 pb-8 shadow-xl sm:p-6 sm:pb-8">
          <header className="mb-4 flex items-start justify-between gap-2">
            <div>
              <h2 id="content-template-load-title" className="text-base font-semibold text-slate-900">
                콘텐츠 템플릿 불러오기
              </h2>
              <p className="mt-1 text-xs text-slate-500">
                활성(ACTIVE) 템플릿만 표시됩니다.
              </p>
            </div>
            <button
              type="button"
              className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              onClick={onClose}
              aria-label="닫기"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                <path d="M6 6l12 12" strokeLinecap="round" />
                <path d="M18 6L6 18" strokeLinecap="round" />
              </svg>
            </button>
          </header>
          <label className="mb-3 block" htmlFor="content-template-load-search">
            <span className="mb-1 block text-xs font-medium text-slate-700">검색</span>
            <Input
              id="content-template-load-search"
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
              }}
              placeholder="템플릿 명 또는 설명"
              className="w-full rounded-md border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-foreground/40 focus:ring-foreground/30"
              autoComplete="off"
            />
          </label>
          {listBody}
        </div>
      </ModalShell>
      <ContentTypePreviewModal
        open={previewTypeId != null}
        contentTypeId={previewTypeId}
        onClose={() => {
          setPreviewTypeId(null);
        }}
      />
    </>
  );
}
