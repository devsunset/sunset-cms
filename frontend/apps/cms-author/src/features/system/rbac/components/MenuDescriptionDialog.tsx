'use client';

import { useCallback, useEffect, useState } from 'react';

import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconSave, IconX } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { apiFetchJson } from '@sunset/api-common';
import { Button } from '@sunset/ui';

type MenuDescriptionDialogProps = Readonly<{
  menuId: number;
  menuLabel: string;
  initialSidebarVisible: boolean;
  onClose: () => void;
  onSaved: (next: { sidebarVisible: boolean }) => void;
}>;

export function MenuDescriptionDialog({
  menuId,
  menuLabel,
  initialSidebarVisible,
  onClose,
  onSaved,
}: MenuDescriptionDialogProps) {
  const { push: toast } = useToast();
  const [sidebarVisible, setSidebarVisible] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setSidebarVisible(initialSidebarVisible);
  }, [initialSidebarVisible]);

  const save = useCallback(async () => {
    if (!(await confirmAction(`메뉴 정보를 저장하시겠습니까?\n메뉴: ${menuLabel}`))) {
      return;
    }
    setSaving(true);
    try {
      const body = await apiFetchJson<unknown>(`/api/admin/system/rbac/menus/${menuId}/description`, {
        method: 'PATCH',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sidebarVisible }),
      });
      if (!body.success) {
        toast({
          title: '메뉴 정보 저장에 실패했습니다',
          description: body.message ?? '요청 처리 중 오류가 발생했습니다.',
          variant: 'destructive',
        });
        return;
      }
      onSaved({ sidebarVisible });
      onClose();
    } catch (err) {
      const description = err instanceof Error ? err.message : '요청 처리 중 오류가 발생했습니다.';
      toast({
        title: '메뉴 정보 저장에 실패했습니다',
        description,
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  }, [menuId, sidebarVisible, onSaved, onClose, menuLabel, toast]);

  return (
    <ModalShell open ariaLabelledBy="menu-desc-dialog-title" onClose={onClose} innerClassName="w-full max-w-lg">
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <div>
            <h2 id="menu-desc-dialog-title" className="text-base font-semibold text-slate-900">
              메뉴 정보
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
        <p className="border-b border-slate-100 px-4 py-2 text-xs text-slate-600">좌측 사이드바 노출 여부를 편집합니다.</p>
        <div className="space-y-4 p-4">
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              className="h-4 w-4 accent-foreground"
              checked={sidebarVisible}
              onChange={(e) => setSidebarVisible(e.target.checked)}
              disabled={saving}
            />
            <span>좌측 메뉴 트리에 노출</span>
          </label>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-4 py-3">
          <Button type="button" variant="outline" onClick={onClose} disabled={saving}>
            <IconX />
            취소
          </Button>
          <Button
            type="button"
            onClick={() => {
              void save();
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
