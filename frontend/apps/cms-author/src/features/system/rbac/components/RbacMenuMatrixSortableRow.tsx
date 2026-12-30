'use client';

import { type ReactNode } from 'react';

import type { RbacMatrixRoleResponse, RbacMenuItemResponse } from '@/features/system/rbac/types';
import { IconGrid, IconGripVertical } from '@/shared/components/UiIcons';

import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Button } from '@sunset/ui';

const td = 'border-b border-slate-100 p-2 align-middle text-xs text-slate-800';

function accessKey(roleId: string, menuId: number): string {
  return `${roleId}-${menuId}`;
}

function menuAccessCellContent(
  role: Readonly<{ id: string; name: string }>,
  menu: Readonly<{ id?: number; label: string }>,
  canUpdate: boolean,
  matrixBusy: boolean,
  accessMap: Map<string, boolean>,
  toggleAccessFn: (roleId: string, menuId: number, allowed: boolean) => Promise<void>,
): ReactNode {
  const mid = menu.id;
  const mk = mid == null ? '' : accessKey(role.id, mid);
  const allowed = mid != null && accessMap.get(mk) === true;
  if (mid == null || !canUpdate) {
    return allowed ? <span className="text-green-700">O</span> : <span className="text-red-600">X</span>;
  }
  return (
    <input
      type="checkbox"
      className="h-4 w-4 accent-foreground"
      checked={allowed}
      disabled={matrixBusy}
      onChange={(e) => {
        void toggleAccessFn(role.id, mid, e.target.checked);
      }}
      aria-label={`${role.name} ${menu.label} 접근`}
    />
  );
}

type MenuWithId = RbacMenuItemResponse & { id: number };

type RbacMenuMatrixSortableRowProps = Readonly<{
  menu: MenuWithId;
  rowIndex: number;
  roles: readonly RbacMatrixRoleResponse[];
  canUpdate: boolean;
  matrixBusy: boolean;
  accessMap: Map<string, boolean>;
  toggleAccess: (roleId: string, menuId: number, allowed: boolean) => Promise<void>;
  onOpenCrud: (menuId: number) => void;
  onOpenDescription: (menuId: number) => void;
}>;

export function RbacMenuMatrixSortableRow({
  menu,
  rowIndex,
  roles,
  canUpdate,
  matrixBusy,
  accessMap,
  toggleAccess,
  onOpenCrud,
  onOpenDescription,
}: RbacMenuMatrixSortableRowProps) {
  const mid = menu.id;
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: mid,
    disabled: !canUpdate,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.65 : 1,
  };

  return (
    <tr ref={setNodeRef} style={style} className={rowIndex % 2 === 0 ? 'bg-white' : 'bg-slate-50/65'}>
      <td className={`${td} w-10 text-center`}>
        {canUpdate ? (
          <button
            type="button"
            className="inline-flex cursor-grab touch-none items-center justify-center rounded p-1 text-slate-500 hover:bg-slate-200/80 active:cursor-grabbing"
            aria-label="순서 변경"
            {...attributes}
            {...listeners}
          >
            <IconGripVertical className="h-4 w-4" />
          </button>
        ) : (
          <span className="text-slate-300">—</span>
        )}
      </td>
      <td className={`${td} max-w-[6rem]`}>
        <span className="line-clamp-2 font-medium text-slate-800" title={menu.groupLabel}>{menu.groupLabel}</span>
      </td>
      <td className={`${td} text-center font-mono text-slate-600`}>{mid}</td>
      <td className={`${td} max-w-[11rem]`}>
        <div className="font-medium text-slate-900">{menu.label}</div>
        <div className="mt-0.5 font-mono text-[10px] text-slate-500">{menu.href}</div>
      </td>
      <td className={`${td} font-mono text-[11px]`}>{menu.matchMode ?? '—'}</td>
      <td className={`${td} font-mono text-[11px]`}>{menu.resourceCode}</td>
      {roles.map((role) => (
        <td key={role.id} className={`${td} text-center`}>
          {menuAccessCellContent(role, menu, canUpdate, matrixBusy, accessMap, toggleAccess)}
        </td>
      ))}
      <td className={td}>
        <div className="flex justify-center">
          {canUpdate ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-[11px]"
              onClick={() => {
                onOpenCrud(mid);
              }}
            >
              <IconGrid />
              Action 제어
            </Button>
          ) : (
            <span className="text-slate-400">—</span>
          )}
        </div>
      </td>
      <td className={td}>
        <div className="flex justify-center">
          {canUpdate ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 text-[11px]"
              onClick={() => {
                onOpenDescription(mid);
              }}
            >
              메뉴 정보
            </Button>
          ) : (
            <span className="text-slate-400">—</span>
          )}
        </div>
      </td>
    </tr>
  );
}
