'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import type { RbacMatrixActionResponse, RbacMatrixRoleResponse } from '@/features/system/rbac/types';
import { ModalShell } from '@/shared/components/ModalShell';
import { IconSave, IconX } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button } from '@sunset/ui';

type ActionDraft = Readonly<{
  allowRead: boolean;
  allowCreate: boolean;
  allowUpdate: boolean;
  allowDelete: boolean;
  allowExport: boolean;
}>;

const emptyAction = (): ActionDraft => ({
  allowRead: false,
  allowCreate: false,
  allowUpdate: false,
  allowDelete: false,
  allowExport: false,
});

const ACTION_FIELDS_BASE: readonly { key: keyof ActionDraft; label: string }[] = [
  { key: 'allowRead', label: '조회' },
  { key: 'allowCreate', label: '등록' },
  { key: 'allowUpdate', label: '수정' },
  { key: 'allowDelete', label: '삭제' },
];

const ACTION_FIELD_EXPORT: { key: 'allowExport'; label: string } = {
  key: 'allowExport',
  label: '다운로드(엑셀파일)',
};

function getDraftFlag(d: ActionDraft, field: keyof ActionDraft): boolean {
  switch (field) {
    case 'allowRead':
      return d.allowRead;
    case 'allowCreate':
      return d.allowCreate;
    case 'allowUpdate':
      return d.allowUpdate;
    case 'allowDelete':
      return d.allowDelete;
    case 'allowExport':
      return d.allowExport;
  }
}

type MenuActionsMatrixModalProps = Readonly<{
  open: boolean;
  menuId: number | null;
  menuLabel: string;
  roles: readonly RbacMatrixRoleResponse[];
  /** 역할별 메뉴 접근 허용 — false 이면 세부 액션 비활성 */
  accessByRoleId: ReadonlyMap<string, boolean>;
  /** 현재 메뉴에 대한 역할별 액션 */
  actionsForMenu: readonly RbacMatrixActionResponse[];
  onClose: () => void;
  onSaveRow: (payload: {
    roleId: string;
    menuId: number;
    allowRead: boolean;
    allowCreate: boolean;
    allowUpdate: boolean;
    allowDelete: boolean;
    allowExport: boolean;
  }) => Promise<boolean>;
  /** 엑셀(XLSX) 내보내기 권한 컬럼 — 해당 메뉴에 다운로드가 없으면 false */
  showExportColumn: boolean;
}>;

export function MenuActionsMatrixModal({
  open,
  menuId,
  menuLabel,
  roles,
  accessByRoleId,
  actionsForMenu,
  onClose,
  onSaveRow,
  showExportColumn,
}: MenuActionsMatrixModalProps) {
  const [draft, setDraft] = useState<Map<string, ActionDraft>>(new Map());
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open !== true || menuId == null) return;
    const next = new Map<string, ActionDraft>();
    for (const r of roles) {
      const row = actionsForMenu.find((a) => a.roleId === r.id);
      next.set(
        r.id,
        row
          ? {
              allowRead: row.allowRead,
              allowCreate: row.allowCreate,
              allowUpdate: row.allowUpdate,
              allowDelete: row.allowDelete,
              allowExport: row.allowExport,
            }
          : emptyAction(),
      );
    }
    setDraft(next);
  }, [open, menuId, roles, actionsForMenu]);

  const toggle = useCallback((roleId: string, field: keyof ActionDraft, value: boolean) => {
    setDraft((prev) => {
      const m = new Map(prev);
      const cur = m.get(roleId) ?? emptyAction();
      let next: ActionDraft;
      switch (field) {
        case 'allowRead':
          next = { ...cur, allowRead: value };
          break;
        case 'allowCreate':
          next = { ...cur, allowCreate: value };
          break;
        case 'allowUpdate':
          next = { ...cur, allowUpdate: value };
          break;
        case 'allowDelete':
          next = { ...cur, allowDelete: value };
          break;
        case 'allowExport':
          next = { ...cur, allowExport: value };
          break;
      }
      m.set(roleId, next);
      return m;
    });
  }, []);

  const actionFields = useMemo(
    () => (showExportColumn ? [...ACTION_FIELDS_BASE, ACTION_FIELD_EXPORT] : ACTION_FIELDS_BASE),
    [showExportColumn],
  );

  const handleSaveAll = async () => {
    if (menuId == null) return;
    if (!(await confirmAction(`메뉴 액션 권한 변경사항을 저장하시겠습니까?\n메뉴: ${menuLabel}`))) {
      return;
    }
    setSaving(true);
    try {
      for (const r of roles) {
        const allowed = accessByRoleId.get(r.id) === true;
        if (!allowed) continue;
        const d = draft.get(r.id) ?? emptyAction();
        const prev = actionsForMenu.find((a) => a.roleId === r.id);
        const changed =
          prev?.allowRead !== d.allowRead ||
          prev?.allowCreate !== d.allowCreate ||
          prev?.allowUpdate !== d.allowUpdate ||
          prev?.allowDelete !== d.allowDelete ||
          prev?.allowExport !== d.allowExport;
        if (changed) {
          const ok = await onSaveRow({
            roleId: r.id,
            menuId,
            ...d,
          });
          if (!ok) return;
        }
      }
      onClose();
    } finally {
      setSaving(false);
    }
  };

  if (open !== true || menuId == null) {
    return null;
  }

  const th =
    'border-b border-border bg-muted px-2 py-2 text-center text-[11px] font-semibold text-muted-foreground';
  const td = 'border-b border-slate-100 px-1 py-1.5 text-center align-middle';

  return (
    <ModalShell open ariaLabelledBy="menu-actions-matrix-title" onClose={onClose} innerClassName="w-full max-w-4xl">
      <div className="max-h-[90vh] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h2 id="menu-actions-matrix-title" className="text-base font-semibold text-slate-900">
              Action 제어
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">{menuLabel}</p>
          </div>
          <button
            type="button"
            className="inline-flex items-center justify-center rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            onClick={onClose}
            aria-label="닫기"
          >
            <IconX className="h-5 w-5" />
          </button>
        </div>
        <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-600">
          {showExportColumn
            ? '메뉴 접근이 허용된 역할만 조회·등록·수정·삭제·다운로드(엑셀파일)를 설정할 수 있습니다. 저장 시 API 권한이 함께 갱신됩니다.'
            : '메뉴 접근이 허용된 역할만 조회·등록·수정·삭제를 설정할 수 있습니다. 저장 시 API 권한이 함께 갱신됩니다.'}
        </p>
        <div className="max-h-[55vh] overflow-auto p-3">
          <table className="w-full min-w-[640px] border-collapse text-xs">
            <thead>
              <tr>
                <th className={`${th} text-left`}>역할</th>
                {actionFields.map((col) => (
                  <th key={col.key} className={th}>
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {roles.map((r) => {
                const accessOk = accessByRoleId.get(r.id) === true;
                const d = draft.get(r.id) ?? emptyAction();
                return (
                  <tr key={r.id} className={accessOk ? 'bg-white' : 'bg-slate-50/80'}>
                    <td className={`${td} text-left font-medium text-slate-800`}>
                      {r.name}
                      {accessOk === false ? (
                        <span className="ml-1 text-[10px] font-normal text-amber-700">(메뉴 접근 없음)</span>
                      ) : null}
                    </td>
                    {actionFields.map((col) => (
                      <td key={col.key} className={td}>
                        <input
                          type="checkbox"
                          className="h-4 w-4 accent-foreground"
                          checked={getDraftFlag(d, col.key)}
                          disabled={accessOk === false}
                          onChange={(e) => toggle(r.id, col.key, e.target.checked)}
                          aria-label={`${r.name} ${col.label}`}
                        />
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            <IconX />
            취소
          </Button>
          <Button
            type="button"
            onClick={() => {
              void handleSaveAll();
            }}
            disabled={saving}
          >
            <IconSave />
            {saving ? '저장 중…' : '저장'}
          </Button>
        </div>
      </div>
    </ModalShell>
  );
}
