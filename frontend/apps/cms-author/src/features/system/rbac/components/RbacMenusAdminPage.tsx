'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { MenuActionsMatrixModal } from '@/features/system/rbac/components/MenuActionsMatrixModal';
import { MenuDescriptionDialog } from '@/features/system/rbac/components/MenuDescriptionDialog';
import { RbacMenuMatrixSortableRow } from '@/features/system/rbac/components/RbacMenuMatrixSortableRow';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { menuSupportsExcelExport } from '@/features/system/rbac/lib/utils/menu-excel-export';
import type {
  RbacMatrixResponse,
  RbacMenuItemResponse,
} from '@/features/system/rbac/types';
import { confirmAction } from '@/shared/lib/confirm-action';

import {
  closestCenter,
  DndContext,
  type DragEndEvent,
  PointerSensor,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';

type MenuWithId = RbacMenuItemResponse & { id: number };
import { useToast } from '@/shared/components/toast/ToastProvider';

import { apiFetchJson } from '@sunset/api-common';
import { cn, EmptyState, ErrorState, Input, TableSkeleton } from '@sunset/ui';

const th =
  'whitespace-nowrap border-b border-border bg-muted px-2 py-2.5 text-center text-xs font-semibold text-muted-foreground';

type GroupBlock = Readonly<{
  groupLabel: string;
  groupSortOrder: number;
  menus: RbacMenuItemResponse[];
}>;

export function RbacMenusAdminPage() {
  const router = useRouter();
  const { push: toast } = useToast();
  const { session, loading: sessionLoading } = useRbacSession();
  const [matrix, setMatrix] = useState<RbacMatrixResponse | null>(null);
  const [matrixLoading, setMatrixLoading] = useState(true);
  const [matrixError, setMatrixError] = useState<string | null>(null);
  const [menuKeyword, setMenuKeyword] = useState('');
  const [matrixBusy, setMatrixBusy] = useState(false);
  const [modalMenuId, setModalMenuId] = useState<number | null>(null);
  const [descMenuId, setDescMenuId] = useState<number | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    }),
  );

  const canRead = canPermission(session, 'RBAC_ADMIN', 'READ');
  const canUpdate = canPermission(session, 'RBAC_ADMIN', 'UPDATE');

  const loadMatrix = useCallback(() => {
    setMatrixLoading(true);
    void apiFetchJson<RbacMatrixResponse>('/api/admin/system/rbac/matrix', {
      credentials: 'same-origin',
    })
      .then((body) => {
        if (!body.success || !body.data) {
          setMatrixError('메뉴·권한 매트릭스를 불러오지 못했습니다.');
          toast({
            title: '메뉴·권한 매트릭스를 불러오지 못했습니다',
            description: body.message ?? '매트릭스를 불러오지 못했습니다.',
            variant: 'destructive',
          });
          return;
        }
        setMatrixError(null);
        setMatrix(body.data);
      })
      .catch(() => {
        setMatrixError('메뉴·권한 매트릭스를 불러오지 못했습니다.');
        toast({
          title: '메뉴·권한 매트릭스를 불러오지 못했습니다',
          description: '네트워크 오류로 매트릭스를 불러오지 못했습니다.',
          variant: 'destructive',
        });
      })
      .finally(() => setMatrixLoading(false));
  }, [toast]);

  useEffect(() => {
    if (sessionLoading) return;
    if (!canRead) {
      router.replace('/admin');
      return;
    }
    loadMatrix();
  }, [session, sessionLoading, router, canRead, loadMatrix]);

  const accessMap = useMemo(() => {
    const m = new Map<string, boolean>();
    if (!matrix?.access) return m;
    for (const a of matrix.access) {
      m.set(`${a.roleId}-${a.menuId}`, a.allowed);
    }
    return m;
  }, [matrix]);

  const toggleAccess = async (
    roleId: string,
    menuId: number,
    allowed: boolean,
  ) => {
    if (!canUpdate) return;
    const roleName =
      matrix?.roles.find((r) => r.id === roleId)?.name ?? String(roleId);
    const menuName =
      matrix?.menus.find((m) => m.id === menuId)?.label ?? String(menuId);
    const actionText = allowed ? '허용' : '차단';
    if (
      !(await confirmAction(
        `메뉴 접근 권한을 변경하시겠습니까?\n역할: ${roleName}\n메뉴: ${menuName}\n변경: ${actionText}`,
      ))
    ) {
      return;
    }
    setMatrixBusy(true);
    try {
      const body = await apiFetchJson<unknown>(
        '/api/admin/system/rbac/matrix/access',
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ roleId, menuId, allowed }),
        },
      );
      if (!body.success) {
        toast({
          title: '접근 권한 저장에 실패했습니다',
          description: body.message ?? '접근 권한 저장에 실패했습니다.',
          variant: 'destructive',
        });
        return;
      }
      setMatrix((prev) => {
        if (!prev) return prev;
        const access = prev.access.map((a) =>
          a.roleId === roleId && a.menuId === menuId ? { ...a, allowed } : a,
        );
        return { ...prev, access };
      });
    } catch {
      toast({
        title: '접근 권한 저장에 실패했습니다',
        description: '네트워크 오류가 발생했습니다.',
        variant: 'destructive',
      });
    } finally {
      setMatrixBusy(false);
    }
  };

  const saveActionRow = async (payload: {
    roleId: string;
    menuId: number;
    allowRead: boolean;
    allowCreate: boolean;
    allowUpdate: boolean;
    allowDelete: boolean;
    allowExport: boolean;
  }): Promise<boolean> => {
    if (!canUpdate) return false;
    const roleName =
      matrix?.roles.find((r) => r.id === payload.roleId)?.name ??
      String(payload.roleId);
    const menuName =
      matrix?.menus.find((m) => m.id === payload.menuId)?.label ??
      String(payload.menuId);
    if (
      !(await confirmAction(
        `세부 액션 권한을 저장하시겠습니까?\n역할: ${roleName}\n메뉴: ${menuName}`,
      ))
    ) {
      return false;
    }
    try {
      const body = await apiFetchJson<unknown>(
        '/api/admin/system/rbac/matrix/actions',
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      if (!body.success) {
        toast({
          title: '세부 권한 저장에 실패했습니다',
          description: body.message ?? '세부 권한 저장에 실패했습니다.',
          variant: 'destructive',
        });
        return false;
      }
      setMatrix((prev) => {
        if (!prev) return prev;
        const actions = prev.actions.map((a) =>
          a.roleId === payload.roleId && a.menuId === payload.menuId
            ? {
                ...a,
                allowRead: payload.allowRead,
                allowCreate: payload.allowCreate,
                allowUpdate: payload.allowUpdate,
                allowDelete: payload.allowDelete,
                allowExport: payload.allowExport,
              }
            : a,
        );
        const has = actions.some(
          (a) => a.roleId === payload.roleId && a.menuId === payload.menuId,
        );
        const nextActions = has
          ? actions
          : [
              ...actions,
              {
                roleId: payload.roleId,
                menuId: payload.menuId,
                allowRead: payload.allowRead,
                allowCreate: payload.allowCreate,
                allowUpdate: payload.allowUpdate,
                allowDelete: payload.allowDelete,
                allowExport: payload.allowExport,
              },
            ];
        return { ...prev, actions: nextActions };
      });
      return true;
    } catch {
      toast({
        title: '세부 권한 저장에 실패했습니다',
        description: '네트워크 오류가 발생했습니다.',
        variant: 'destructive',
      });
      return false;
    }
  };

  const menusForMatrix = useMemo(
    () => (matrix?.menus ?? []).filter((m) => m.enabled !== false),
    [matrix],
  );

  const groupBlocks = useMemo((): GroupBlock[] => {
    const map = new Map<string, RbacMenuItemResponse[]>();
    for (const m of menusForMatrix) {
      const key = m.groupLabel ?? '';
      let arr = map.get(key);
      if (arr == null) {
        arr = [];
        map.set(key, arr);
      }
      arr.push(m);
    }
    for (const arr of map.values()) {
      arr.sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
    }
    const blocks: GroupBlock[] = [];
    for (const [groupLabel, menus] of map.entries()) {
      blocks.push({
        groupLabel,
        groupSortOrder: menus[0]?.groupSortOrder ?? 0,
        menus,
      });
    }
    blocks.sort((a, b) => a.groupSortOrder - b.groupSortOrder);
    return blocks;
  }, [menusForMatrix]);

  const visibleBlocks = useMemo((): GroupBlock[] => {
    const kw = menuKeyword.trim().toLowerCase();
    if (kw.length === 0) return groupBlocks;
    return groupBlocks
      .map((block) => ({
        ...block,
        menus: block.menus.filter(
          (m) =>
            m.label.toLowerCase().includes(kw) ||
            (m.href ?? '').toLowerCase().includes(kw) ||
            block.groupLabel.toLowerCase().includes(kw),
        ),
      }))
      .filter((block) => block.menus.length > 0);
  }, [groupBlocks, menuKeyword]);
  const visibleMenuCount = useMemo(
    () => visibleBlocks.reduce((sum, b) => sum + b.menus.length, 0),
    [visibleBlocks],
  );

  const handleDragEnd = async (event: DragEndEvent) => {
    if (!canUpdate) return;
    // 검색 중에는 일부만 보이므로 순서 변경을 막는다(잘못된 순서 저장 방지).
    if (menuKeyword.trim().length > 0) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const activeId = Number(active.id);
    const overId = Number(over.id);
    if (Number.isNaN(activeId) || Number.isNaN(overId)) return;

    const activeMenu = menusForMatrix.find((m) => m.id === activeId);
    const overMenu = menusForMatrix.find((m) => m.id === overId);
    if (!activeMenu || !overMenu) return;
    const glActive = activeMenu.groupLabel ?? '';
    const glOver = overMenu.groupLabel ?? '';
    if (glActive !== glOver) return;

    const block = groupBlocks.find((b) => b.groupLabel === glActive);
    if (!block) return;
    const oldIndex = block.menus.findIndex((m) => m.id === activeId);
    const newIndex = block.menus.findIndex((m) => m.id === overId);
    if (oldIndex < 0 || newIndex < 0) return;
    const next = arrayMove(block.menus, oldIndex, newIndex);
    const ids = next.map((m) => m.id).filter((id): id is number => id != null);
    if (
      !(await confirmAction(
        `메뉴 정렬 순서를 저장하시겠습니까?\n그룹: ${glActive}`,
      ))
    ) {
      return;
    }

    try {
      const body = await apiFetchJson<unknown>(
        '/api/admin/system/rbac/menus/reorder',
        {
          method: 'PATCH',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ groupLabel: glActive, menuIdsInOrder: ids }),
        },
      );
      if (!body.success) {
        toast({
          title: '메뉴 순서 저장에 실패했습니다',
          description: body.message ?? '순서 저장에 실패했습니다.',
          variant: 'destructive',
        });
        return;
      }
      loadMatrix();
    } catch {
      toast({
        title: '메뉴 순서 저장에 실패했습니다',
        description: '네트워크 오류가 발생했습니다.',
        variant: 'destructive',
      });
    }
  };

  const modalMenu = useMemo(() => {
    if (modalMenuId == null || matrix == null) return null;
    return matrix.menus.find((m) => m.id === modalMenuId) ?? null;
  }, [modalMenuId, matrix]);

  const modalAccessMap = useMemo(() => {
    const m = new Map<string, boolean>();
    if (matrix == null || modalMenuId == null) return m;
    for (const a of matrix.access) {
      if (a.menuId === modalMenuId) {
        m.set(a.roleId, a.allowed);
      }
    }
    return m;
  }, [matrix, modalMenuId]);

  const modalActions = useMemo(() => {
    if (matrix == null || modalMenuId == null) return [];
    return matrix.actions.filter((a) => a.menuId === modalMenuId);
  }, [matrix, modalMenuId]);

  const descMenu = useMemo(() => {
    if (descMenuId == null || matrix == null) return null;
    return matrix.menus.find((m) => m.id === descMenuId) ?? null;
  }, [descMenuId, matrix]);

  if (sessionLoading) {
    return (
      <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
        <TableSkeleton rows={8} columns={6} />
      </div>
    );
  }

  if (!canRead) {
    return null;
  }

  const roles = matrix?.roles ?? [];

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full max-w-xs">
          <Input
            type="search"
            value={menuKeyword}
            onChange={(e) => setMenuKeyword(e.target.value)}
            placeholder="메뉴 이름·경로·그룹 검색"
            aria-label="메뉴 검색"
            className="h-9"
          />
        </div>
        <p className="text-sm text-slate-600" aria-live="polite">
          총{' '}
          <span className="font-semibold text-slate-800">
            {visibleMenuCount}
          </span>
          개 메뉴
          {menuKeyword.trim().length > 0
            ? ' (검색 중에는 순서 변경이 비활성화됩니다)'
            : null}
        </p>
      </div>
      {matrixLoading && matrix == null ? (
        <div className="overflow-hidden rounded-xl border border-slate-200/80 bg-white shadow-sm">
          <TableSkeleton rows={8} columns={6} />
        </div>
      ) : null}
      {!matrixLoading && matrixError && matrix == null ? (
        <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm">
          <ErrorState title={matrixError} onRetry={loadMatrix} />
        </div>
      ) : null}
      {matrix && visibleBlocks.length === 0 ? (
        <div className="rounded-xl border border-slate-200/80 bg-white shadow-sm">
          <EmptyState
            title="검색 조건에 맞는 메뉴가 없습니다."
            description="메뉴 이름이나 경로의 일부로 검색해 보세요."
          />
        </div>
      ) : null}
      {matrix && visibleBlocks.length > 0 && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <div
            className={cn(
              'overflow-x-auto rounded-xl border border-slate-200/80 bg-white shadow-sm',
            )}
          >
            <table className="w-full min-w-[960px] border-collapse text-xs">
              <thead>
                <tr>
                  <th className={`${th} w-10`} aria-label="순서" />
                  <th className={`${th} min-w-[5rem] text-left`}>그룹</th>
                  <th className={th}>ID</th>
                  <th className={`${th} min-w-[10rem] text-left`}>메뉴</th>
                  <th className={th}>match</th>
                  <th className={th}>리소스</th>
                  {roles.map((role) => (
                    <th key={role.id} className={`${th} min-w-[4.5rem]`}>
                      {role.name}
                    </th>
                  ))}
                  <th className={`${th} min-w-[5.5rem]`}>Action 제어</th>
                  <th className={`${th} min-w-[4rem]`}>메뉴 정보</th>
                </tr>
              </thead>
              <tbody>
                {visibleBlocks.map((block) => (
                  <SortableContext
                    key={block.groupLabel}
                    items={block.menus
                      .map((m) => m.id)
                      .filter((id): id is number => id != null)}
                    strategy={verticalListSortingStrategy}
                  >
                    {block.menus
                      .filter((m): m is MenuWithId => m.id != null)
                      .map((menu, mi) => (
                        <RbacMenuMatrixSortableRow
                          key={menu.id}
                          menu={menu}
                          rowIndex={mi}
                          roles={roles}
                          canUpdate={canUpdate}
                          matrixBusy={matrixBusy}
                          accessMap={accessMap}
                          toggleAccess={toggleAccess}
                          onOpenCrud={setModalMenuId}
                          onOpenDescription={setDescMenuId}
                        />
                      ))}
                  </SortableContext>
                ))}
              </tbody>
            </table>
          </div>
        </DndContext>
      )}

      {modalMenu?.id != null && (
        <MenuActionsMatrixModal
          open={modalMenuId != null}
          menuId={modalMenu.id}
          menuLabel={modalMenu.label}
          roles={roles}
          accessByRoleId={modalAccessMap}
          actionsForMenu={modalActions}
          showExportColumn={menuSupportsExcelExport(modalMenu)}
          onClose={() => setModalMenuId(null)}
          onSaveRow={saveActionRow}
        />
      )}

      {descMenuId != null && descMenu?.id != null && (
        <MenuDescriptionDialog
          menuId={descMenu.id}
          menuLabel={descMenu.label}
          initialSidebarVisible={descMenu.sidebarVisible !== false}
          onClose={() => setDescMenuId(null)}
          onSaved={({ sidebarVisible }) => {
            const did = descMenu.id;
            setMatrix((prev) =>
              prev
                ? {
                    ...prev,
                    menus: prev.menus.map((m) =>
                      m.id === did ? { ...m, sidebarVisible } : m,
                    ),
                  }
                : prev,
            );
          }}
        />
      )}
    </div>
  );
}
