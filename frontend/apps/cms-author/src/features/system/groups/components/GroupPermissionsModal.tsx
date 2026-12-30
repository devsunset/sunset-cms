'use client';

import { useEffect, useMemo, useState } from 'react';

import {
  useAdminGroupPermissions,
  useReplaceAdminGroupPermissions,
} from '@/features/system/groups/hooks/useAdminGroups';
import type {
  GroupPermissionAction,
  GroupPermissionItem,
  GroupResponse,
} from '@/features/system/groups/types';
import { AdminScrollableModalCard } from '@/shared/components/AdminScrollableModalCard';
import { TextField } from '@/shared/components/FilterControls';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconSave, IconX } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button } from '@sunset/ui';

const ACTIONS: readonly { action: GroupPermissionAction; label: string }[] = [
  { action: 'READ', label: '조회' },
  { action: 'CREATE', label: '등록' },
  { action: 'UPDATE', label: '수정' },
  { action: 'DELETE', label: '삭제' },
  { action: 'EXPORT_EXCEL', label: '엑셀' },
  { action: 'PUBLISH', label: '발행' },
  { action: 'APPROVE', label: '승인' },
];

/** 부여하면 관리 권한 자체를 넘기는 민감 리소스 — 저장 전 경고한다. */
const SENSITIVE_RESOURCES = new Set([
  'RBAC_ADMIN',
  'USER_ADMIN',
  'GROUP_COMPANY',
]);

function keyOf(item: GroupPermissionItem): string {
  return `${item.resourceCode}:${item.action}`;
}

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

/**
 * 그룹 추가 권한 모달 — 소속 사용자에게 역할 권한에 더해 부여할 권한을
 * 리소스×액션 체크박스로 설정한다. 그룹이 미사용이면 권한은 적용되지 않는다.
 */
export function GroupPermissionsModal({
  group,
  canEdit,
  onClose,
}: Readonly<{
  group: GroupResponse | null;
  /** GROUP_COMPANY UPDATE + RBAC_ADMIN UPDATE 동시 보유 여부 */
  canEdit: boolean;
  onClose: () => void;
}>) {
  const [search, setSearch] = useState('');
  const [checked, setChecked] = useState<ReadonlySet<string>>(new Set());
  const [loadedGroupId, setLoadedGroupId] = useState<number | null>(null);
  const { push: toast } = useToast();

  const { data, isLoading, error, refetch } = useAdminGroupPermissions(
    group?.id ?? null,
  );
  const replace = useReplaceAdminGroupPermissions();

  useEffect(() => {
    setSearch('');
    setLoadedGroupId(null);
  }, [group?.id]);

  // 서버 값을 처음 받았을 때만 체크 상태를 초기화한다(편집 중 덮어쓰기 방지).
  useEffect(() => {
    if (data != null && loadedGroupId !== data.groupId) {
      setChecked(new Set(data.permissions.map(keyOf)));
      setLoadedGroupId(data.groupId);
    }
  }, [data, loadedGroupId]);

  const catalog = useMemo(() => data?.catalog ?? [], [data]);
  const visibleCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter(
      (row) =>
        row.resourceCode.toLowerCase().includes(q) ||
        (row.menuLabels ?? '').toLowerCase().includes(q) ||
        (row.groupLabels ?? '').toLowerCase().includes(q),
    );
  }, [catalog, search]);

  const initialKeys = useMemo(
    () => new Set((data?.permissions ?? []).map(keyOf)),
    [data],
  );
  const dirty =
    checked.size !== initialKeys.size ||
    [...checked].some((k) => !initialKeys.has(k));
  const sensitiveChecked = [...checked].some((k) =>
    SENSITIVE_RESOURCES.has(k.split(':')[0]),
  );

  const toggle = (
    resourceCode: string,
    action: GroupPermissionAction,
    next: boolean,
  ) => {
    setChecked((prev) => {
      const set = new Set(prev);
      if (next) {
        set.add(`${resourceCode}:${action}`);
        // 조회 없이 수정만 되는 반쪽 권한 방지(서버도 동일하게 보정한다).
        set.add(`${resourceCode}:READ`);
      } else if (action === 'READ') {
        // 조회 해제 시 같은 리소스의 나머지 액션도 함께 해제한다.
        for (const { action: a } of ACTIONS) {
          set.delete(`${resourceCode}:${a}`);
        }
      } else {
        set.delete(`${resourceCode}:${action}`);
      }
      return set;
    });
  };

  const submit = async () => {
    if (group == null) return;
    if (sensitiveChecked) {
      const ok = await confirmAction(
        '권한 관리·사용자 관리·그룹 관리 같은 민감한 권한이 포함되어 있습니다.\n' +
          '이 그룹의 모든 소속 사용자에게 해당 관리 권한이 부여됩니다. 저장하시겠습니까?',
      );
      if (!ok) return;
    }
    const permissions: GroupPermissionItem[] = [...checked].sort().map((k) => {
      const [resourceCode, action] = k.split(':');
      return {
        resourceCode,
        action: action as GroupPermissionAction,
      };
    });
    try {
      const result = await replace.mutateAsync({
        id: group.id,
        permissions,
      });
      setChecked(new Set(result.permissions.map(keyOf)));
      toast({
        title: '그룹 권한 저장 완료',
        description:
          result.permissions.length === 0
            ? '그룹 추가 권한이 모두 해제됐습니다.'
            : `추가 권한 ${result.permissions.length}건이 소속 사용자에게 적용됩니다.`,
      });
      onClose();
    } catch (e) {
      toast({
        title: '그룹 권한 저장 실패',
        description: errorMessage(e, '저장에 실패했습니다.'),
        variant: 'destructive',
      });
    }
  };

  let body;
  if (isLoading) {
    body = (
      <p className="py-8 text-center text-sm text-slate-500">
        그룹 권한을 불러오는 중입니다…
      </p>
    );
  } else if (error) {
    body = (
      <div className="flex flex-col items-center gap-2 py-8">
        <p className="text-sm text-red-700">그룹 권한을 불러오지 못했습니다.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
        >
          다시 시도
        </Button>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col gap-3">
        <div className="rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-700 ring-1 ring-slate-200">
          <p>
            그룹 권한은 소속 사용자의{' '}
            <strong>역할 권한에 더해지는 추가 권한</strong>
            입니다. 그룹 소속 자체는 자산 저장소·데이터 범위를 나누는 테넌트
            격리이고, 여기서 정한 권한이 기능 사용 범위를 넓힙니다.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            조회 권한을 부여하면 해당 메뉴가 사이드바에 나타나고, 그룹을
            미사용으로 바꾸면 그룹 권한은 적용되지 않습니다.
            {canEdit
              ? ''
              : ' 설정 변경은 그룹 관리와 권한 관리(RBAC_ADMIN 수정) 권한을 모두 가진 관리자만 할 수 있어 지금은 조회만 가능합니다.'}
          </p>
          {group == null || group.enabled ? null : (
            <p className="mt-1 text-xs font-medium text-amber-800">
              지금 이 그룹은 미사용 상태라 아래 권한이 소속 사용자에게 적용되지
              않습니다.
            </p>
          )}
        </div>

        <div className="flex items-end gap-2">
          <div className="min-w-0 flex-1">
            <TextField
              label="리소스·메뉴 검색"
              value={search}
              onChange={setSearch}
              placeholder="예: 콘텐츠, CONTENT"
            />
          </div>
          {canEdit ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 shrink-0 rounded-lg"
              disabled={checked.size === 0}
              onClick={() => setChecked(new Set())}
            >
              전체 해제
            </Button>
          ) : null}
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-200">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">메뉴 · 리소스</th>
                {ACTIONS.map(({ action, label }) => (
                  <th
                    key={action}
                    className="w-16 px-2 py-2 text-center font-medium"
                  >
                    {label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visibleCatalog.map((row) => {
                const hasDistinctLabel =
                  row.menuLabels != null && row.menuLabels !== row.resourceCode;
                let subLabel: React.ReactNode = null;
                if (hasDistinctLabel) {
                  subLabel = (
                    <span className="block text-xs text-slate-500">
                      {row.groupLabels ? `${row.groupLabels} · ` : ''}
                      <span className="font-mono">{row.resourceCode}</span>
                    </span>
                  );
                } else if (row.groupLabels) {
                  subLabel = (
                    <span className="block text-xs text-slate-500">
                      {row.groupLabels}
                    </span>
                  );
                }
                return (
                  <tr
                    key={row.resourceCode}
                    className="border-t border-slate-100"
                  >
                    <td className="px-3 py-2">
                      <span className="block font-medium text-slate-900">
                        {row.menuLabels ?? row.resourceCode}
                        {SENSITIVE_RESOURCES.has(row.resourceCode) ? (
                          <span className="ml-1.5 inline-flex items-center rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-medium text-red-700 ring-1 ring-red-600/20">
                            민감
                          </span>
                        ) : null}
                      </span>
                      {subLabel}
                    </td>
                    {ACTIONS.map(({ action, label }) => {
                      const disabled =
                        !canEdit ||
                        (action === 'EXPORT_EXCEL' && !row.supportsExport) ||
                        ((action === 'PUBLISH' || action === 'APPROVE') &&
                          row.resourceCode !== 'CONTENT');
                      let disabledTitle: string | undefined;
                      if (action === 'EXPORT_EXCEL' && !row.supportsExport) {
                        disabledTitle =
                          '엑셀 다운로드를 지원하지 않는 리소스입니다.';
                      } else if (
                        (action === 'PUBLISH' || action === 'APPROVE') &&
                        row.resourceCode !== 'CONTENT'
                      ) {
                        disabledTitle =
                          '발행·승인 권한은 콘텐츠 리소스에만 부여할 수 있습니다.';
                      }
                      return (
                        <td key={action} className="px-2 py-2 text-center">
                          <input
                            type="checkbox"
                            className="h-4 w-4 accent-amber-600 disabled:opacity-30"
                            checked={checked.has(
                              `${row.resourceCode}:${action}`,
                            )}
                            disabled={disabled}
                            aria-label={`${row.menuLabels ?? row.resourceCode} ${label} 권한`}
                            title={disabledTitle}
                            onChange={(e) =>
                              toggle(row.resourceCode, action, e.target.checked)
                            }
                          />
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
              {visibleCatalog.length === 0 ? (
                <tr className="border-t border-slate-100">
                  <td
                    colSpan={1 + ACTIONS.length}
                    className="px-3 py-6 text-center text-slate-500"
                  >
                    검색 조건에 맞는 리소스가 없습니다.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>

        <p className="text-sm text-slate-600" aria-live="polite">
          선택된 추가 권한{' '}
          <span className="font-semibold text-slate-800">{checked.size}</span>건
          {dirty ? ' · 저장되지 않은 변경이 있습니다.' : ''}
        </p>
      </div>
    );
  }

  return (
    <ModalShell
      open={group != null}
      onClose={onClose}
      innerClassName="w-full max-w-[min(94vw,56rem)]"
    >
      <AdminScrollableModalCard
        title={
          group == null
            ? '그룹 권한'
            : `그룹 권한 — ${group.name}(${group.code})`
        }
        onClose={onClose}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              className="rounded-lg"
              onClick={onClose}
              disabled={replace.isPending}
            >
              <IconX className="mr-1 h-4 w-4" />
              닫기
            </Button>
            {canEdit ? (
              <Button
                type="button"
                className="rounded-lg"
                disabled={replace.isPending || !dirty || isLoading}
                onClick={() => void submit()}
              >
                <IconSave className="mr-1 h-4 w-4" />
                {replace.isPending ? '저장 중…' : '권한 저장'}
              </Button>
            ) : null}
          </>
        }
      >
        {body}
      </AdminScrollableModalCard>
    </ModalShell>
  );
}
