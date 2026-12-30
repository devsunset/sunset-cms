'use client';

import type { ReactNode } from 'react';

import type { CommonCodeGroupResponse } from '@/features/system/code/types';
import { IconGripVertical } from '@/shared/components/UiIcons';

import { closestCenter, DndContext, type DragEndEvent, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Badge, Button, cn, EmptyState } from '@sunset/ui';

export function GroupsSection(
  props: Readonly<{
    dragGroupsEnabled: boolean;
    groupSensors: ReturnType<typeof useSensors>;
    onGroupDragEnd: (e: DragEndEvent) => void;
    displayGroups: CommonCodeGroupResponse[];
    selectedGroupId: number | null;
    canUpdate: boolean;
    reorderPending: boolean;
    onSelectGroup: (id: number) => void;
    onEditGroup: (g: CommonCodeGroupResponse) => void;
  }>,
) {
  if (props.dragGroupsEnabled) {
    return (
      <DndContext
        sensors={props.groupSensors}
        collisionDetection={closestCenter}
        onDragEnd={props.onGroupDragEnd}
      >
        <table className="w-full table-fixed text-sm">
          <thead className="sticky top-0 bg-slate-50">
            <tr>
              <th className="w-10 px-2 py-2 text-left" scope="col">
                <span className="sr-only">순서</span>
              </th>
              <th className="w-[9rem] px-3 py-2 text-left">키</th>
              <th className="min-w-0 px-3 py-2 text-left">이름</th>
              <th className="w-[6.5rem] whitespace-nowrap px-3 py-2 text-right">
                상태
              </th>
              <th className="w-[5.75rem] whitespace-nowrap px-3 py-2 text-right">
                수정
              </th>
            </tr>
          </thead>
          <SortableContext
            items={props.displayGroups.map((g) => g.id)}
            strategy={verticalListSortingStrategy}
          >
            <tbody>
              {props.displayGroups.length === 0 ? (
                <tr>
                  <td colSpan={5}>
                    <EmptyState
                      compact
                      title="등록된 공통코드 그룹이 없습니다."
                    />
                  </td>
                </tr>
              ) : null}
              {props.displayGroups.map((g) => {
                const active = g.id === props.selectedGroupId;
                return (
                  <SortableRow
                    key={g.id}
                    id={g.id}
                    disabled={!props.canUpdate || props.reorderPending}
                    dragLabel={`그룹 순서 변경: ${g.groupName}`}
                  >
                    <td className="px-3 py-2 font-mono text-xs">
                      <button
                        type="button"
                        className={cn(
                          'block w-full truncate text-left',
                          active ? 'text-foreground' : 'text-slate-700',
                        )}
                        onClick={() => props.onSelectGroup(g.id)}
                        title={g.groupKey}
                      >
                        {g.groupKey}
                      </button>
                    </td>
                    <td className="min-w-0 px-3 py-2">
                      <div className="flex min-w-0 items-center gap-2">
                        <button
                          type="button"
                          className={cn(
                            'min-w-0 truncate text-left',
                            active
                              ? 'font-semibold text-slate-900'
                              : 'text-slate-800',
                          )}
                          onClick={() => props.onSelectGroup(g.id)}
                          title={g.groupName}
                        >
                          {g.groupName}
                        </button>
                        {g.systemOnly === true ? (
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
                      <Badge variant={g.enabled ? 'success' : 'muted'}>
                        {g.enabled ? '사용' : '미사용'}
                      </Badge>
                    </td>
                    <td className="px-3 py-2 text-right">
                      {props.canUpdate ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8 rounded-lg px-2"
                          type="button"
                          onClick={() => props.onEditGroup(g)}
                        >
                          수정
                        </Button>
                      ) : (
                        <span className="inline-block text-xs text-slate-400">
                          —
                        </span>
                      )}
                    </td>
                  </SortableRow>
                );
              })}
            </tbody>
          </SortableContext>
        </table>
      </DndContext>
    );
  }

  return (
    <table className="w-full table-fixed text-sm">
      <thead className="sticky top-0 bg-slate-50">
        <tr>
          <th className="w-[9rem] px-3 py-2 text-left">키</th>
          <th className="min-w-0 px-3 py-2 text-left">이름</th>
          <th className="w-[6.5rem] whitespace-nowrap px-3 py-2 text-right">
            상태
          </th>
          <th className="w-[5.75rem] whitespace-nowrap px-3 py-2 text-right">
            수정
          </th>
        </tr>
      </thead>
      <tbody>
        {props.displayGroups.length === 0 ? (
          <tr>
            <td colSpan={4}>
              <EmptyState compact title="등록된 공통코드 그룹이 없습니다." />
            </td>
          </tr>
        ) : null}
        {props.displayGroups.map((g) => {
          const active = g.id === props.selectedGroupId;
          return (
            <tr
              key={g.id}
              className={cn('border-t', active && 'bg-accent')}
            >
              <td className="px-3 py-2 font-mono text-xs">
                <button
                  type="button"
                  className={cn(
                    'block w-full truncate text-left',
                    active ? 'text-foreground' : 'text-slate-700',
                  )}
                  onClick={() => props.onSelectGroup(g.id)}
                  title={g.groupKey}
                >
                  {g.groupKey}
                </button>
              </td>
              <td className="min-w-0 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <button
                    type="button"
                    className={cn(
                      'min-w-0 truncate text-left',
                      active
                        ? 'font-semibold text-slate-900'
                        : 'text-slate-800',
                    )}
                    onClick={() => props.onSelectGroup(g.id)}
                    title={g.groupName}
                  >
                    {g.groupName}
                  </button>
                  {g.systemOnly === true ? (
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
                <Badge variant={g.enabled ? 'success' : 'muted'}>
                  {g.enabled ? '사용' : '미사용'}
                </Badge>
              </td>
              <td className="px-3 py-2 text-right">
                {props.canUpdate ? (
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 rounded-lg px-2"
                    type="button"
                    onClick={() => props.onEditGroup(g)}
                  >
                    수정
                  </Button>
                ) : (
                  <span className="inline-block text-xs text-slate-400">—</span>
                )}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

export function SortHandle({
  label,
  disabled,
  attributes,
  listeners,
}: Readonly<
  { label: string; disabled: boolean } & ReturnType<typeof useSortable>
>) {
  return (
    <button
      type="button"
      className="inline-flex cursor-grab touch-none rounded p-1 text-slate-500 hover:bg-slate-100 active:cursor-grabbing disabled:cursor-not-allowed disabled:opacity-40"
      aria-label={label}
      disabled={disabled}
      {...attributes}
      {...listeners}
    >
      <IconGripVertical className="h-4 w-4" />
    </button>
  );
}

export function SortableRow({
  id,
  disabled,
  dragLabel,
  children,
}: Readonly<{
  id: number;
  disabled: boolean;
  dragLabel: string;
  children: ReactNode;
}>) {
  const sortable = useSortable({ id, disabled });
  const style = {
    transform: CSS.Transform.toString(sortable.transform),
    transition: sortable.transition,
    opacity: sortable.isDragging ? 0.65 : 1,
  };
  return (
    <tr ref={sortable.setNodeRef} style={style} className="border-t">
      <td className="w-10 px-2 py-2 align-middle">
        <SortHandle label={dragLabel} disabled={disabled} {...sortable} />
      </td>
      {children}
    </tr>
  );
}
