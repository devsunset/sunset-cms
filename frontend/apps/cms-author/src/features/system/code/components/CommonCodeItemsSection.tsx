'use client';


import type { CommonCodeItemResponse } from '@/features/system/code/types';

import { SortableRow } from './CommonCodeGroupsSection';

import { closestCenter, DndContext, type DragEndEvent, useSensors } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Badge, Button } from '@sunset/ui';

/** 하위 열: 자식이 있으면 보기, 없으면 등록(동작은 동일 — 해당 행으로 이동) */
export function childHierarchyButtonLabel(
  item: Readonly<Pick<CommonCodeItemResponse, 'childCount'>>,
): string {
  return (item.childCount ?? 0) > 0 ? '보기' : '등록';
}

export function ItemsSection(
  props: Readonly<{
    selectedGroupId: number | null;
    dragItemsEnabled: boolean;
    itemSensors: ReturnType<typeof useSensors>;
    onItemDragEnd: (e: DragEndEvent) => void;
    displayItems: CommonCodeItemResponse[];
    canUpdate: boolean;
    reorderPending: boolean;
    onEditItem: (i: CommonCodeItemResponse) => void;
    onNavigateChildren: (i: CommonCodeItemResponse) => void;
  }>,
) {
  if (props.selectedGroupId == null) {
    return (
      <div className="p-4 text-sm text-slate-500">
        그룹을 선택해 주세요.
      </div>
    );
  }

  if (props.dragItemsEnabled) {
    return (
      <DndContext
        sensors={props.itemSensors}
        collisionDetection={closestCenter}
        onDragEnd={props.onItemDragEnd}
      >
        <table className="w-full min-w-[720px] table-fixed text-sm">
          <thead className="sticky top-0 bg-slate-50">
            <tr>
              <th className="w-10 px-2 py-2 text-left" scope="col">
                <span className="sr-only">순서</span>
              </th>
              <th className="w-[calc((100%-20.5rem)/2)] min-w-0 px-2 py-2 text-left">
                코드
              </th>
              <th className="w-[calc((100%-20.5rem)/2)] min-w-0 px-3 py-2 text-left">
                이름
              </th>
              <th className="w-[6.5rem] whitespace-nowrap px-3 py-2 text-right">
                상태
              </th>
              <th className="w-[5.75rem] whitespace-nowrap px-3 py-2 text-right">
                수정
              </th>
              <th className="w-[5.75rem] whitespace-nowrap px-3 py-2 text-right">
                하위
              </th>
            </tr>
          </thead>
          <SortableContext
            items={props.displayItems.map((i) => i.id)}
            strategy={verticalListSortingStrategy}
          >
            <tbody>
              {props.displayItems.map((i) => (
                <SortableRow
                  key={i.id}
                  id={i.id}
                  disabled={!props.canUpdate || props.reorderPending}
                  dragLabel={`코드 순서 변경: ${i.name}`}
                >
                  <td className="min-w-0 break-words px-2 py-2 font-mono text-xs">
                    {i.code}
                  </td>
                  <td className="min-w-0 px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="min-w-0 truncate" title={i.name}>{i.name}</span>
                      {i.systemOnly === true ? (
                        <Badge
                          variant="muted"
                          className="shrink-0 px-1.5 py-0 text-[10px]"
                        >
                          시스템
                        </Badge>
                      ) : null}
                    </div>
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Badge variant={i.enabled ? 'success' : 'muted'}>
                      {i.enabled ? '사용' : '미사용'}
                    </Badge>
                  </td>
                  <td className="px-3 py-2 text-right">
                    {props.canUpdate ? (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-8 rounded-lg px-2"
                        type="button"
                        onClick={() => props.onEditItem(i)}
                      >
                        수정
                      </Button>
                    ) : (
                      <span className="inline-block text-xs text-slate-400">
                        —
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 rounded-lg px-2"
                      type="button"
                      aria-label={`하위 ${childHierarchyButtonLabel(i)}`}
                      onClick={() => props.onNavigateChildren(i)}
                    >
                      {childHierarchyButtonLabel(i)}
                    </Button>
                  </td>
                </SortableRow>
              ))}
            </tbody>
          </SortableContext>
        </table>
      </DndContext>
    );
  }

  return (
    <table className="w-full min-w-[720px] table-fixed text-sm">
      <thead className="sticky top-0 bg-slate-50">
        <tr>
          <th className="w-[calc((100%-18rem)/2)] min-w-0 px-2 py-2 text-left">
            코드
          </th>
          <th className="w-[calc((100%-18rem)/2)] min-w-0 px-3 py-2 text-left">
            이름
          </th>
          <th className="w-[6.5rem] whitespace-nowrap px-3 py-2 text-right">
            상태
          </th>
          <th className="w-[5.75rem] whitespace-nowrap px-3 py-2 text-right">
            수정
          </th>
          <th className="w-[5.75rem] whitespace-nowrap px-3 py-2 text-right">
            하위
          </th>
        </tr>
      </thead>
      <tbody>
        {props.displayItems.map((i) => (
          <tr key={i.id} className="border-t">
            <td className="min-w-0 break-words px-2 py-2 font-mono text-xs">
              {i.code}
            </td>
            <td className="min-w-0 px-3 py-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="min-w-0 truncate" title={i.name}>{i.name}</span>
                {i.systemOnly === true ? (
                  <Badge
                    variant="muted"
                    className="shrink-0 px-1.5 py-0 text-[10px]"
                  >
                    시스템
                  </Badge>
                ) : null}
              </div>
            </td>
            <td className="px-3 py-2 text-right">
              <Badge variant={i.enabled ? 'success' : 'muted'}>
                {i.enabled ? '사용' : '미사용'}
              </Badge>
            </td>
            <td className="px-3 py-2 text-right">
              {props.canUpdate ? (
                <Button
                  size="sm"
                  variant="outline"
                  className="h-8 rounded-lg px-2"
                  type="button"
                  onClick={() => props.onEditItem(i)}
                >
                  수정
                </Button>
              ) : (
                <span className="inline-block text-xs text-slate-400">—</span>
              )}
            </td>
            <td className="px-3 py-2 text-right">
              <Button
                size="sm"
                variant="outline"
                className="h-8 rounded-lg px-2"
                type="button"
                aria-label={`하위 ${childHierarchyButtonLabel(i)}`}
                onClick={() => props.onNavigateChildren(i)}
              >
                {childHierarchyButtonLabel(i)}
              </Button>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
