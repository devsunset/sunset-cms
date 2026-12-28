'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useAdminDepartmentOptions, useAdminRoleOptions, useCreateAdminUser, useEnabledGroups } from '@/features/system/user/hooks/useAdminUserDetail';
import { buildAdminUserCreateBody, USER_ACCOUNT_STATUS_OPTIONS } from '@/features/system/user/services/users';
import { FormFieldLabel } from '@/shared/components/field-label';
import { DatetimeLocalField, FILTER_CONTROL_CLASS, TextField } from '@/shared/components/FilterControls';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconSave } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';
import { fmtUnknownError } from '@/shared/lib/fmt-unknown-error';

import { Button, cn,Select } from '@sunset/ui';

const selectClassEnabled = cn(FILTER_CONTROL_CLASS, 'mt-1');

type CreateDraft = Readonly<{
  userId: string;
  username: string;
  email: string;
  accountStatus: string;
  roleId: string;
  departmentId: string;
  phone: string;
  validFrom: string;
  validUntil: string;
  groupIds: number[];
  defaultGroupId: number | null;
}>;

function emptyCreateDraft(): CreateDraft {
  return {
    userId: '',
    username: '',
    email: '',
    accountStatus: 'ACTIVE',
    roleId: '',
    departmentId: '',
    phone: '',
    validFrom: '',
    validUntil: '',
    groupIds: [],
    defaultGroupId: null,
  };
}

const textFieldFormLabel = {
  labelClassName: 'gap-1.5 text-sm',
  labelSpanClassName: 'font-medium text-slate-700',
} as const;

/** `/admin/system/users/new` — USER_ADMIN·CREATE 권한(시드상 최고 관리자) */
export default function UserCreatePage() {
  const router = useRouter();
  const { push: toast } = useToast();
  const { session, loading: rbacLoading, error: rbacError } = useRbacSession();
  const canCreate = canPermission(session, 'USER_ADMIN', 'CREATE');
  const { data: roleOptions, error: roleOptionsError } = useAdminRoleOptions(!rbacLoading && canCreate);
  const { data: departmentOptions } = useAdminDepartmentOptions(!rbacLoading && canCreate);
  const { data: enabledGroups } = useEnabledGroups(!rbacLoading && canCreate);
  const createMutation = useCreateAdminUser();
  const [draft, setDraft] = useState<CreateDraft>(emptyCreateDraft);
  const accessDeniedToast = useRef(false);

  useEffect(() => {
    if (rbacError) {
      toast({ title: '권한 정보를 불러오지 못했습니다', variant: 'destructive' });
    }
  }, [rbacError, toast]);

  useEffect(() => {
    if (rbacLoading || canCreate || accessDeniedToast.current) {
      return;
    }
    accessDeniedToast.current = true;
    toast({
      title: '접근 거부',
      description: '계정을 등록할 권한이 없습니다.',
      variant: 'destructive',
    });
  }, [rbacLoading, canCreate, toast]);

  const setField = (key: keyof CreateDraft, v: string) => {
    setDraft((prev) => ({ ...prev, [key]: v }));
  };

  const toggleGroup = (groupId: number, checked: boolean) => {
    setDraft((prev) => {
      const nextIds = checked ? [...prev.groupIds, groupId] : prev.groupIds.filter((id) => id !== groupId);
      const dedup = Array.from(new Set(nextIds));
      let defaultGroupId: number | null;
      if (prev.defaultGroupId != null && dedup.includes(prev.defaultGroupId)) {
        defaultGroupId = prev.defaultGroupId;
      } else if (dedup.length > 0) {
        defaultGroupId = dedup[0];
      } else {
        defaultGroupId = null;
      }
      return { ...prev, groupIds: dedup, defaultGroupId };
    });
  };

  const statusOptions = USER_ACCOUNT_STATUS_OPTIONS.filter((o) => o.value !== '');

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate) {
      return;
    }
    const userId = draft.userId.trim();
    if (userId.length === 0) {
      toast({ title: '입력 확인', description: '사용자ID를 입력하세요.', variant: 'warning' });
      return;
    }
    const usernameTrim = draft.username.trim();
    if (usernameTrim.length === 0) {
      toast({ title: '입력 확인', description: '사용자명을 입력하세요.', variant: 'warning' });
      return;
    }
    const em = draft.email.trim();
    if (em.length === 0) {
      toast({ title: '입력 확인', description: '이메일을 입력하세요.', variant: 'warning' });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      toast({ title: '입력 확인', description: '이메일 형식을 확인하세요.', variant: 'warning' });
      return;
    }
    if (draft.roleId.length === 0) {
      toast({ title: '입력 확인', description: '역할을 선택하세요.', variant: 'warning' });
      return;
    }
    if (draft.groupIds.length > 0 && draft.defaultGroupId == null) {
      toast({ title: '입력 확인', description: '기본 그룹을 선택하세요.', variant: 'warning' });
      return;
    }
    const body = buildAdminUserCreateBody(draft);
    void (async () => {
      if (!userId) return;
      const ok = await confirmAction(
        `관리자 계정을 생성하시겠습니까?\n사용자ID: ${userId}\n임시 비밀번호는 서버에서 발급되며(메일 연동 전 로그로만 확인 가능), 최초 로그인 시 비밀번호 변경이 필요합니다.`,
      );
      if (!ok) return;
      createMutation.mutate(body, {
        onSuccess: (data) => {
          toast({ title: '저장했습니다.', variant: 'success' });
          router.push(`/admin/system/users/${encodeURIComponent(data.userId)}`);
        },
        onError: (err) => {
          toast({
            title: '저장에 실패했습니다',
            description: err instanceof Error ? err.message : fmtUnknownError(err),
            variant: 'destructive',
          });
        },
      });
    })();
  };

  if (rbacLoading) {
    return <p className="text-sm text-slate-500">권한 확인 중…</p>;
  }

  if (rbacError) {
    return <p className="text-sm text-slate-600">권한 정보를 표시할 수 없습니다. 잠시 후 다시 시도하세요.</p>;
  }

  if (!canCreate) {
    return <p className="text-sm text-slate-600">이 페이지에 접근할 권한이 없습니다.</p>;
  }

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">사용자 정보</h2>
            <p className="mt-1 text-xs text-slate-500">사용자를 관리합니다.</p>
          </div>
          <Link href="/admin/system/users" className="text-sm font-medium text-blue-700 hover:text-blue-900">
            ← 목록
          </Link>
        </div>
        {roleOptionsError ? (
          <output className="mt-3 block text-xs text-amber-700" aria-live="polite">
            역할 목록을 불러오지 못했습니다. 역할 선택은 제한될 수 있습니다.
          </output>
        ) : null}
      </div>

      {/* 커스텀 입력 확인 토스트를 쓰므로 브라우저 기본 검증은 끈다(켜져 있으면 토스트에 도달하지 못한다). */}
      <form onSubmit={onSubmit} noValidate className="space-y-8 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-6">
        <section className="space-y-4">
          <header className="border-b border-slate-200 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">입력·관리</h2>
            <p className="mt-1 text-xs text-slate-500">편집 가능한 항목입니다. 값이 있으면 오른쪽 ×로 비울 수 있습니다.</p>
          </header>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label="사용자ID"
              value={draft.userId}
              onChange={(v) => setField('userId', v)}
              showClear
              autoComplete="username"
              required
              {...textFieldFormLabel}
            />
            <TextField
              label="사용자명"
              value={draft.username}
              onChange={(v) => setField('username', v)}
              showClear
              required
              {...textFieldFormLabel}
            />

            <TextField
              label="이메일"
              value={draft.email}
              onChange={(v) => setField('email', v)}
              inputType="email"
              autoComplete="email"
              showClear
              required
              {...textFieldFormLabel}
            />

            <div>
              <label className="flex flex-col gap-1" htmlFor="c-status">
                <FormFieldLabel required={false} className="text-sm font-medium text-slate-700">
                  계정 상태
                </FormFieldLabel>
                <Select
                  id="c-status"
                  className={selectClassEnabled}
                  value={draft.accountStatus}
                  onChange={(e) => setField('accountStatus', e.target.value)}
                >
                  {statusOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </label>
            </div>

            <div>
              {roleOptions != null && roleOptions.length > 0 ? (
                <label className="flex flex-col gap-1" htmlFor="c-role">
                  <FormFieldLabel required className="text-sm font-medium text-slate-700">
                    역할
                  </FormFieldLabel>
                  <Select
                    id="c-role"
                    className={selectClassEnabled}
                    value={draft.roleId}
                    required
                    onChange={(e) => setField('roleId', e.target.value)}
                  >
                    <option value="">선택</option>
                    {roleOptions.map((r) => (
                      <option key={r.id} value={String(r.id)}>
                        {r.label} ({r.name})
                      </option>
                    ))}
                  </Select>
                </label>
              ) : (
                <p className="text-sm text-slate-500">역할 목록을 불러오는 중…</p>
              )}
            </div>

            <div>
              <label className="flex flex-col gap-1" htmlFor="c-dept">
                <FormFieldLabel required={false} className="text-sm font-medium text-slate-700">
                  부서
                </FormFieldLabel>
                <Select
                  id="c-dept"
                  className={selectClassEnabled}
                  value={draft.departmentId}
                  onChange={(e) => setField('departmentId', e.target.value)}
                >
                  <option value="">(미지정)</option>
                  {(departmentOptions ?? []).map((d) => (
                    <option key={d.id} value={String(d.id)}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </Select>
              </label>
            </div>

            <TextField
              label="전화번호"
              value={draft.phone}
              onChange={(v) => setField('phone', v)}
              inputType="tel"
              autoComplete="tel"
              showClear
              {...textFieldFormLabel}
            />

            <div className="sm:col-span-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/80 p-3">
              <p className="pl-[1.125rem] text-sm font-medium text-slate-700">그룹 멤버십</p>
              <p className="mt-1 pl-[1.125rem] text-xs text-slate-500">복수 선택 가능, 기본 그룹 1개를 지정합니다.</p>
              <div className="mt-2 space-y-2">
                {(enabledGroups ?? []).map((g) => {
                  const checked = draft.groupIds.includes(g.id);
                  return (
                    <label key={g.id} className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => toggleGroup(g.id, e.target.checked)}
                      />
                      <span className="font-mono text-xs text-slate-500">{g.code}</span>
                      <span>{g.name}</span>
                      {checked ? (
                        <input
                          type="radio"
                          name="default-group-create"
                          className="ml-3"
                          checked={draft.defaultGroupId === g.id}
                          onChange={() => setDraft((prev) => ({ ...prev, defaultGroupId: g.id }))}
                        />
                      ) : null}
                      {checked ? <span className="text-xs text-slate-500">기본</span> : null}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-2 sm:grid sm:grid-cols-2 sm:gap-4">
              <DatetimeLocalField
                label="계정 유효 시작"
                value={draft.validFrom}
                onChange={(v) => setField('validFrom', v)}
                timePreset="start"
                labelClassName="gap-1.5 text-sm"
                labelSpanClassName="font-medium text-slate-700"
              />
              <DatetimeLocalField
                label="계정 유효 종료"
                value={draft.validUntil}
                onChange={(v) => setField('validUntil', v)}
                timePreset="end"
                labelClassName="gap-1.5 text-sm"
                labelSpanClassName="font-medium text-slate-700"
              />
            </div>
            <p className="sm:col-span-2 text-xs text-slate-500">
              유효 기간을 비우면 서버에서 시작은 현재 시각, 종료는 무기한(9999-12-31)으로 설정합니다.
            </p>
          </div>
        </section>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <Button type="submit" className="rounded-lg" disabled={createMutation.isPending}>
            <IconSave className="mr-1" />
            {createMutation.isPending ? '저장 중…' : '저장'}
          </Button>
        </div>
      </form>
    </div>
  );
}
