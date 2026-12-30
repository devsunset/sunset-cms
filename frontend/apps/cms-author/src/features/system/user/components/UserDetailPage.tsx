'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';

import { useSetAdminHeadingOverride } from '@/features/admin-layout/lib/context/AdminHeadingOverrideContext';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { SkinSettingsSection } from '@/features/system/user/components/SkinSettingsSection';
import {
  useAdminDepartmentOptions,
  useAdminRoleOptions,
  useAdminUserDetail,
  useAdminUserPasswordReset,
  useDeleteAdminUser,
  useEnabledGroups,
  usePatchAdminUser,
} from '@/features/system/user/hooks/useAdminUserDetail';
import { USER_ACCOUNT_STATUS_OPTIONS } from '@/features/system/user/services/users';
import type {
  AdminUserDetail,
  AdminUserRoleOption,
} from '@/features/system/user/types';
import { FormFieldLabel } from '@/shared/components/FieldLabel';
import {
  DatetimeLocalField,
  FILTER_CONTROL_CLASS,
  TextField,
} from '@/shared/components/FilterControls';
import { ReadonlyStat } from '@/shared/components/ReadonlyStat';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconSave, IconTrash } from '@/shared/components/UiIcons';
import { useToastQueryError } from '@/shared/hooks/useToastQueryError';
import {
  isFormDirty,
  useUnsavedChangesGuard,
} from '@/shared/hooks/useUnsavedChangesGuard';
import { confirmAction } from '@/shared/lib/confirm-action';
import { fmtUnknownError } from '@/shared/lib/fmt-unknown-error';

import {
  Badge,
  Button,
  cn,
  EmptyState,
  ErrorState,
  formatDateTimeDisplay,
  PanelSkeleton,
  Select,
} from '@sunset/ui';

function toDatetimeLocalValue(iso: string | null | undefined): string {
  if (!iso) {
    return '';
  }
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    return '';
  }
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** 세션의 로그인 ID(NextAuth user.id = cms_user.userid) */
function parseSessionLoginId(
  session: { user?: { id?: string | null } } | null,
): string {
  const raw = session?.user?.id;
  if (raw == null || raw === '') {
    return '';
  }
  return raw.trim();
}

type Draft = {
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
};

function emptyDraft(): Draft {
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

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function trimProfileOrToast(
  draft: Draft,
  toast: (o: {
    title: string;
    description: string;
    variant: 'warning';
  }) => void,
): { usernameTrim: string; emailTrim: string } | null {
  const usernameTrim = draft.username.trim();
  const emailTrim = draft.email.trim();
  if (usernameTrim.length === 0) {
    toast({
      title: '입력 확인',
      description: '사용자명을 입력하세요.',
      variant: 'warning',
    });
    return null;
  }
  if (emailTrim.length === 0) {
    toast({
      title: '입력 확인',
      description: '이메일을 입력하세요.',
      variant: 'warning',
    });
    return null;
  }
  if (!EMAIL_SHAPE.test(emailTrim)) {
    toast({
      title: '입력 확인',
      description: '이메일 형식을 확인하세요.',
      variant: 'warning',
    });
    return null;
  }
  return { usernameTrim, emailTrim };
}

const selectClass = (disabled: boolean) =>
  cn(
    FILTER_CONTROL_CLASS,
    'mt-1',
    disabled && 'cursor-not-allowed bg-slate-50 text-slate-600',
  );

type UserDetailFormProps = Readonly<{
  data: AdminUserDetail;
  draft: Draft;
  canManageUsers: boolean;
  roleOptions: readonly AdminUserRoleOption[] | undefined;
  departmentOptions:
    ReadonlyArray<{ id: number; code: string; name: string }> | undefined;
  enabledGroups:
    ReadonlyArray<{ id: number; code: string; name: string }> | undefined;
  roleOptionsError: boolean;
  patchPending: boolean;
  passwordResetPending: boolean;
  canDeleteUser: boolean;
  deletePending: boolean;
  /** 저장 안 한 변경이 있는지 */
  dirty: boolean;
  onFieldChange: (key: keyof Draft, v: string) => void;
  onToggleGroup: (groupId: number, checked: boolean) => void;
  onDefaultGroupChange: (groupId: number) => void;
  onPasswordReset: () => void;
  onDeleteUser: () => void;
  onSubmit: (e: React.FormEvent) => void;
}>;

function UserDetailForm({
  data,
  draft,
  canManageUsers,
  roleOptions,
  departmentOptions,
  enabledGroups,
  roleOptionsError,
  patchPending,
  passwordResetPending,
  canDeleteUser,
  deletePending,
  dirty,
  onFieldChange,
  onToggleGroup,
  onDefaultGroupChange,
  onPasswordReset,
  onDeleteUser,
  onSubmit,
}: UserDetailFormProps) {
  const statusOptions = USER_ACCOUNT_STATUS_OPTIONS.filter(
    (o) => o.value !== '',
  );

  return (
    <div className="flex min-h-0 w-full flex-1 flex-col gap-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">
              사용자 정보
            </h2>
            <p className="mt-1 text-xs text-slate-500">사용자를 관리합니다.</p>
          </div>
          {canManageUsers ? (
            <Link
              href="/admin/system/users"
              className="text-sm font-medium text-foreground hover:text-foreground"
            >
              ← 목록
            </Link>
          ) : null}
        </div>

        {canManageUsers && roleOptionsError ? (
          <output
            className="mt-3 block text-xs text-amber-700"
            aria-live="polite"
          >
            역할 목록을 불러오지 못했습니다. 역할 변경은 제한될 수 있습니다.
          </output>
        ) : null}
      </div>

      {/* 커스텀 입력 확인 토스트를 쓰므로 브라우저 기본 검증은 끈다. */}
      <form
        onSubmit={onSubmit}
        noValidate
        className="space-y-8 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-6"
      >
        <section className="space-y-4">
          <header className="border-b border-slate-200 pb-3">
            <h2 className="text-sm font-semibold text-slate-900">입력·관리</h2>
            <p className="mt-1 text-xs text-slate-500">
              편집 가능한 항목입니다. 값이 있으면 오른쪽 ×로 비울 수 있습니다.
            </p>
          </header>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <TextField
              label="사용자ID"
              value={draft.userId}
              onChange={() => {}}
              disabled
              showClear={false}
              autoComplete="username"
              required
              {...textFieldFormLabel}
            />
            <TextField
              label="사용자명"
              value={draft.username}
              onChange={(v) => onFieldChange('username', v)}
              showClear
              required
              {...textFieldFormLabel}
            />
            <div>
              <TextField
                label="이메일"
                value={draft.email}
                onChange={(v) => onFieldChange('email', v)}
                inputType="email"
                autoComplete="email"
                required
                {...textFieldFormLabel}
              />
              {draft.email.trim().length === 0 ? (
                <p className="mt-1 text-xs text-slate-500">
                  최초 관리자 계정은 이메일이 비어 있을 수 있습니다. 저장하려면
                  이메일을 입력하세요.
                </p>
              ) : null}
            </div>

            <div>
              <label className="flex flex-col gap-1" htmlFor="u-status">
                <FormFieldLabel
                  required={false}
                  className="text-sm font-medium text-slate-700"
                >
                  계정 상태
                </FormFieldLabel>
                <Select
                  id="u-status"
                  className={selectClass(!canManageUsers)}
                  value={draft.accountStatus}
                  disabled={!canManageUsers}
                  onChange={(e) =>
                    onFieldChange('accountStatus', e.target.value)
                  }
                >
                  {draft.accountStatus === '' ||
                  statusOptions.some(
                    (o) => o.value === draft.accountStatus,
                  ) ? null : (
                    <option value={draft.accountStatus}>
                      {draft.accountStatus}
                    </option>
                  )}
                  {statusOptions.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
              </label>
              {canManageUsers ? null : (
                <p className="mt-1 text-xs text-slate-500">
                  최고 관리자만 변경할 수 있습니다.
                </p>
              )}
            </div>

            <div>
              {canManageUsers &&
              roleOptions != null &&
              roleOptions.length > 0 ? (
                <label className="flex flex-col gap-1" htmlFor="u-role">
                  <FormFieldLabel
                    required
                    className="text-sm font-medium text-slate-700"
                  >
                    역할
                  </FormFieldLabel>
                  <Select
                    id="u-role"
                    className={selectClass(false)}
                    value={draft.roleId}
                    required
                    onChange={(e) => onFieldChange('roleId', e.target.value)}
                  >
                    {draft.roleId === '' ? (
                      <option value="">선택</option>
                    ) : null}
                    {draft.roleId === '' ||
                    roleOptions.some(
                      (r) => String(r.id) === draft.roleId,
                    ) ? null : (
                      <option value={draft.roleId}>
                        {data.roleName || draft.roleId}
                      </option>
                    )}
                    {roleOptions.map((r) => (
                      <option key={r.id} value={String(r.id)}>
                        {r.label} ({r.name})
                      </option>
                    ))}
                  </Select>
                </label>
              ) : (
                <>
                  <FormFieldLabel
                    required={false}
                    className="text-sm font-medium text-slate-700"
                  >
                    역할
                  </FormFieldLabel>
                  <div className="mt-1 rounded-lg border border-dashed border-slate-300 bg-slate-50/80 px-3 py-2.5">
                    <p className="text-sm text-slate-800">{data.roleName}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      최고 관리자만 역할을 변경할 수 있습니다.
                    </p>
                  </div>
                </>
              )}
            </div>

            <div>
              <label className="flex flex-col gap-1" htmlFor="u-dept">
                <FormFieldLabel
                  required={false}
                  className="text-sm font-medium text-slate-700"
                >
                  부서
                </FormFieldLabel>
                <Select
                  id="u-dept"
                  className={selectClass(false)}
                  value={draft.departmentId}
                  onChange={(e) =>
                    onFieldChange('departmentId', e.target.value)
                  }
                >
                  <option value="">(미지정)</option>
                  {draft.departmentId === '' ||
                  (departmentOptions ?? []).some(
                    (d) => String(d.id) === draft.departmentId,
                  ) ? null : (
                    <option value={draft.departmentId}>
                      {data.departmentName ?? draft.departmentId}
                      {data.departmentCode ? ` (${data.departmentCode})` : ''}
                    </option>
                  )}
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
              onChange={(v) => onFieldChange('phone', v)}
              inputType="tel"
              autoComplete="tel"
              {...textFieldFormLabel}
            />

            {canManageUsers ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/80 p-3 sm:col-span-2">
                <p className="pl-[1.125rem] text-sm font-medium text-slate-700">
                  그룹 멤버십
                </p>
                <p className="mt-1 pl-[1.125rem] text-xs text-slate-500">
                  복수 선택 가능, 기본 그룹 1개를 지정합니다.
                </p>
                <div className="mt-2 space-y-2">
                  {(enabledGroups ?? []).map((g) => {
                    const checked = draft.groupIds.includes(g.id);
                    return (
                      <label
                        key={g.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            onToggleGroup(g.id, e.target.checked)
                          }
                        />
                        <span className="font-mono text-xs text-slate-500">
                          {g.code}
                        </span>
                        <span>{g.name}</span>
                        {checked ? (
                          <input
                            type="radio"
                            name="default-group-detail"
                            className="ml-3"
                            checked={draft.defaultGroupId === g.id}
                            onChange={() => onDefaultGroupChange(g.id)}
                          />
                        ) : null}
                        {checked ? (
                          <span className="text-xs text-slate-500">기본</span>
                        ) : null}
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/80 p-3 sm:col-span-2">
                <p className="text-xs font-medium text-slate-600">
                  그룹 멤버십
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {(data.groups ?? [])
                    .map((g) => `${g.groupCode}${g.isDefault ? '(기본)' : ''}`)
                    .join(', ') || '없음'}
                </p>
              </div>
            )}

            {canManageUsers ? (
              <div className="sm:col-span-2 sm:grid sm:grid-cols-2 sm:gap-4">
                <DatetimeLocalField
                  label="계정 유효 시작"
                  value={draft.validFrom}
                  onChange={(v) => onFieldChange('validFrom', v)}
                  timePreset="start"
                  labelClassName="gap-1.5 text-sm"
                  labelSpanClassName="font-medium text-slate-700"
                />
                <DatetimeLocalField
                  label="계정 유효 종료"
                  value={draft.validUntil}
                  onChange={(v) => onFieldChange('validUntil', v)}
                  timePreset="end"
                  labelClassName="gap-1.5 text-sm"
                  labelSpanClassName="font-medium text-slate-700"
                />
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/80 p-3 sm:col-span-2">
                <p className="text-xs font-medium text-slate-600">
                  계정 유효 기간
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <ReadonlyStat
                    label="시작"
                    value={formatDateTimeDisplay(data.validFrom)}
                  />
                  <ReadonlyStat
                    label="종료"
                    value={formatDateTimeDisplay(data.validUntil)}
                  />
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-lg border border-dashed border-border bg-muted/40 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-md border border-border bg-card px-2 py-0.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">
              읽기 전용
            </span>
            <h2 className="text-sm font-semibold text-foreground">
              시스템·감사
            </h2>
          </div>
          <p className="mb-4 text-xs leading-relaxed text-muted-foreground">
            서버에서 자동으로 기록되는 값입니다. 이 화면에서는 수정할 수
            없습니다.
          </p>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <ReadonlyStat label="로그인 ID" value={data.userId ?? '—'} />
            <ReadonlyStat
              label="마지막 로그인"
              value={formatDateTimeDisplay(data.lastLoginAt)}
            />
            <ReadonlyStat
              label="생성 시각"
              value={formatDateTimeDisplay(data.createdAt)}
            />
            <ReadonlyStat
              label="수정 시각"
              value={formatDateTimeDisplay(data.updatedAt)}
            />
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {canManageUsers ? (
              <Button
                type="button"
                variant="outline"
                className="rounded-lg border-border text-foreground hover:bg-muted"
                disabled={patchPending || passwordResetPending || deletePending}
                onClick={onPasswordReset}
              >
                {passwordResetPending ? '처리 중…' : '비밀번호 초기화'}
              </Button>
            ) : null}
            {canDeleteUser ? (
              <Button
                type="button"
                variant="destructive"
                className="rounded-lg"
                disabled={patchPending || passwordResetPending || deletePending}
                onClick={onDeleteUser}
              >
                <IconTrash className="mr-1" />
                {deletePending ? '삭제 중…' : '삭제(탈퇴 처리)'}
              </Button>
            ) : null}
          </div>
          <div className="flex items-center gap-2">
            {dirty ? (
              <Badge
                variant="warning"
                dot
                title="아직 저장하지 않은 변경 사항이 있습니다. 저장 버튼을 눌러야 반영됩니다."
              >
                변경 사항 있음
              </Badge>
            ) : null}
            <Button
              type="submit"
              className="rounded-lg"
              disabled={patchPending || passwordResetPending}
            >
              <IconSave className="mr-1" />
              {patchPending ? '저장 중…' : '저장'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}

/** `/admin/system/users/[userId]` — 본인 프로필 또는 USER_ADMIN 권한자 전체 편집 */
export function UserDetailPage() {
  const params = useParams();
  const { push: toast } = useToast();
  const { data: session, status: sessionStatus } = useSession();
  const rawId = params?.id;
  const userKey =
    typeof rawId === 'string' ? decodeURIComponent(rawId).trim() : '';

  const { session: rbacSession } = useRbacSession();
  const canReadUsers = canPermission(rbacSession, 'USER_ADMIN', 'READ');
  const canManageUsers = canPermission(rbacSession, 'USER_ADMIN', 'UPDATE');
  const canDeleteUsers = canPermission(rbacSession, 'USER_ADMIN', 'DELETE');
  const router = useRouter();
  const sessionReady = sessionStatus === 'authenticated';
  const sessionLoginId = parseSessionLoginId(session);
  const idValid = userKey.length > 0;
  const canAccess =
    sessionReady && idValid && (sessionLoginId === userKey || canReadUsers);
  const isSelf = sessionReady && idValid && sessionLoginId === userKey;
  const setHeadingOverride = useSetAdminHeadingOverride();
  useEffect(() => {
    // 내정보로 들어온 경우 페이지 제목이 '사용자 관리'로 보이지 않게 한다.
    if (isSelf) {
      setHeadingOverride({
        label: '내정보',
        description: '내 정보를 확인하고 수정합니다.',
      });
      return () => setHeadingOverride(null);
    }
    return undefined;
  }, [isSelf, setHeadingOverride]);

  const { data, isLoading, error, refetch } = useAdminUserDetail(
    userKey,
    canAccess,
  );
  useToastQueryError(error, {
    title: '사용자 정보를 불러오지 못했습니다',
    enabled: canAccess,
  });
  const { data: roleOptions, error: roleOptionsError } = useAdminRoleOptions(
    canReadUsers && canAccess,
  );
  const { data: departmentOptions } = useAdminDepartmentOptions(canAccess);
  const { data: enabledGroups } = useEnabledGroups(canManageUsers && canAccess);
  const patchMutation = usePatchAdminUser(userKey);
  const passwordResetMutation = useAdminUserPasswordReset(userKey);
  const deleteUserMutation = useDeleteAdminUser();

  const onPasswordReset = useCallback(() => {
    if (!canManageUsers || !canAccess) {
      return;
    }
    void (async () => {
      passwordResetMutation.mutate(undefined, {
        onSuccess: (msg) => {
          toast({
            title: '비밀번호 초기화',
            description: msg,
            variant: 'success',
          });
        },
        onError: (err: unknown) => {
          toast({
            title: '비밀번호 초기화 실패',
            description:
              err instanceof Error ? err.message : fmtUnknownError(err),
            variant: 'destructive',
          });
        },
      });
    })();
  }, [canAccess, canManageUsers, passwordResetMutation, toast]);

  const onDeleteUser = useCallback(() => {
    void (async () => {
      const ok = await confirmAction(
        `사용자를 삭제(탈퇴 처리)하시겠습니까?\n대상: ${userKey}\n작성 이력은 보존되고 로그인은 차단됩니다.`,
      );
      if (!ok) return;
      try {
        await deleteUserMutation.mutateAsync(userKey);
        toast({ title: '사용자를 삭제했습니다.', variant: 'success' });
        router.push('/admin/system/users');
      } catch (err) {
        toast({
          title: '사용자 삭제 실패',
          description:
            err instanceof Error ? err.message : fmtUnknownError(err),
          variant: 'destructive',
        });
      }
    })();
  }, [deleteUserMutation, router, toast, userKey]);

  const invalidIdToast = useRef(false);
  const accessDeniedToast = useRef(false);
  const roleOptionsToast = useRef(false);

  useEffect(() => {
    if (!roleOptionsError) {
      roleOptionsToast.current = false;
      return;
    }
    if (roleOptionsToast.current) {
      return;
    }
    roleOptionsToast.current = true;
    toast({
      title: '역할 목록을 불러오지 못했습니다',
      description: '역할 변경이 제한될 수 있습니다.',
      variant: 'warning',
    });
  }, [roleOptionsError, toast]);

  useEffect(() => {
    if (!sessionReady || idValid) {
      return;
    }
    if (invalidIdToast.current) {
      return;
    }
    invalidIdToast.current = true;
    toast({
      title: '잘못된 요청',
      description: '사용자 ID가 올바르지 않습니다.',
      variant: 'warning',
    });
  }, [sessionReady, idValid, toast]);

  useEffect(() => {
    if (!sessionReady || !idValid || canAccess) {
      return;
    }
    if (accessDeniedToast.current) {
      return;
    }
    accessDeniedToast.current = true;
    toast({
      title: '접근 거부',
      description: '이 사용자 정보에 접근할 권한이 없습니다.',
      variant: 'warning',
    });
  }, [sessionReady, idValid, canAccess, toast]);

  const [draft, setDraft] = useState<Draft>(emptyDraft);
  /** 마지막으로 불러온 값. 현재 draft와 다르면 저장 안 한 변경이 있는 것이다. */
  const [savedDraft, setSavedDraft] = useState<Draft | null>(null);
  const dirty = isFormDirty(draft, savedDraft);
  useUnsavedChangesGuard(dirty);

  useEffect(() => {
    if (data == null) {
      return;
    }
    const loadedDraft: Draft = {
      userId: data.userId ?? '',
      username: data.username ?? '',
      email: data.email ?? '',
      accountStatus: data.accountStatus ?? 'ACTIVE',
      roleId: data.roleId ?? '',
      departmentId: data.departmentId == null ? '' : String(data.departmentId),
      phone: data.phone ?? '',
      validFrom: toDatetimeLocalValue(data.validFrom),
      validUntil: toDatetimeLocalValue(data.validUntil),
      groupIds: (data.groups ?? []).map((g) => g.groupId),
      defaultGroupId:
        (data.groups ?? []).find((g) => g.isDefault)?.groupId ?? null,
    };
    setDraft(loadedDraft);
    setSavedDraft(loadedDraft);
  }, [data]);

  const setField = (key: keyof Draft, v: string) => {
    setDraft((prev) => ({ ...prev, [key]: v }));
  };

  const toggleGroup = (groupId: number, checked: boolean) => {
    setDraft((prev) => {
      const nextIds = checked
        ? [...prev.groupIds, groupId]
        : prev.groupIds.filter((id) => id !== groupId);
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

  const setDefaultGroup = (groupId: number) => {
    setDraft((prev) => ({ ...prev, defaultGroupId: groupId }));
  };

  const patchSettledHandlers = {
    onSuccess: () => {
      toast({ title: '저장했습니다.', variant: 'success' });
    },
    onError: (err: unknown) => {
      toast({
        title: '저장에 실패했습니다',
        description: err instanceof Error ? err.message : fmtUnknownError(err),
        variant: 'destructive',
      });
    },
  };

  const onSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canAccess) {
      return;
    }
    const trimmed = trimProfileOrToast(draft, toast);
    if (trimmed == null) {
      return;
    }
    const { usernameTrim, emailTrim } = trimmed;
    void (async () => {
      const ok = await confirmAction(
        `사용자 정보를 저장하시겠습니까?\n대상: ${usernameTrim}`,
      );
      if (!ok) return;

      if (canManageUsers) {
        const groupIds = draft.groupIds;
        if (groupIds.length > 0 && draft.defaultGroupId == null) {
          toast({
            title: '입력 확인',
            description: '기본 그룹을 선택하세요.',
            variant: 'warning',
          });
          return;
        }
        if (draft.roleId.length === 0) {
          toast({
            title: '입력 확인',
            description: '역할을 선택하세요.',
            variant: 'warning',
          });
          return;
        }
        patchMutation.mutate(
          {
            username: usernameTrim,
            email: emailTrim,
            accountStatus: draft.accountStatus,
            roleId: draft.roleId,
            departmentId:
              draft.departmentId.length > 0
                ? Number(draft.departmentId)
                : undefined,
            phone: draft.phone,
            validFrom:
              draft.validFrom.length > 0
                ? new Date(draft.validFrom).toISOString()
                : undefined,
            validUntil:
              draft.validUntil.length > 0
                ? new Date(draft.validUntil).toISOString()
                : undefined,
            groupIds,
            defaultGroupId: draft.defaultGroupId ?? undefined,
          },
          patchSettledHandlers,
        );
        return;
      }
      patchMutation.mutate(
        {
          username: usernameTrim,
          departmentId:
            draft.departmentId.length > 0
              ? Number(draft.departmentId)
              : undefined,
          phone: draft.phone,
          email: emailTrim,
        },
        patchSettledHandlers,
      );
    })();
  };

  if (sessionStatus === 'loading') {
    return <p className="text-sm text-slate-500">세션 확인 중…</p>;
  }

  if (sessionStatus === 'unauthenticated') {
    return <p className="text-sm text-slate-600">로그인이 필요합니다.</p>;
  }

  if (!userKey.length) {
    return (
      <p className="text-sm text-slate-600">
        표시할 사용자를 찾을 수 없습니다.
      </p>
    );
  }

  if (!canAccess) {
    return (
      <p className="text-sm text-slate-600">
        이 페이지에 접근할 권한이 없습니다.
      </p>
    );
  }

  if (isLoading) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <PanelSkeleton lines={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <ErrorState
          title="사용자 정보를 불러오지 못했습니다."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  if (data == null) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <EmptyState title="표시할 사용자 정보가 없습니다." />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <UserDetailForm
        data={data}
        draft={draft}
        canManageUsers={canManageUsers}
        roleOptions={roleOptions}
        departmentOptions={departmentOptions}
        enabledGroups={enabledGroups}
        roleOptionsError={roleOptionsError != null}
        patchPending={patchMutation.isPending}
        dirty={dirty}
        passwordResetPending={
          canManageUsers ? passwordResetMutation.isPending : false
        }
        canDeleteUser={
          canDeleteUsers && !isSelf && data.accountStatus !== 'WITHDRAWN'
        }
        deletePending={deleteUserMutation.isPending}
        onFieldChange={setField}
        onToggleGroup={toggleGroup}
        onDefaultGroupChange={setDefaultGroup}
        onPasswordReset={canManageUsers ? onPasswordReset : () => {}}
        onDeleteUser={onDeleteUser}
        onSubmit={onSubmit}
      />
      {isSelf ? <SkinSettingsSection /> : null}
    </div>
  );
}
