'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

import {
  publicAccountRequestFormSchema,
  type PublicAccountRequestFormValues,
  sanitizePhoneInput,
  sanitizeUserIdInput,
} from '@/features/system/request/lib/public-account-request-schema';
import type {
  AdminDepartmentOption,
  AdminGroupOption,
  AdminUserRoleOption,
} from '@/features/system/user/types';
import { FieldLabel } from '@/shared/components/field-label';
import {
  DatetimeLocalField,
  FILTER_CONTROL_CLASS,
} from '@/shared/components/FilterControls';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { confirmAction } from '@/shared/lib/confirm-action';

import { zodResolver } from '@hookform/resolvers/zod';
import { apiFetchJson } from '@sunset/api-common';
import { Button, cn, Input, PageTitle, Select } from '@sunset/ui';
import { useQuery } from '@tanstack/react-query';

/** Input과 동일한 토큰·포커스 링 (textarea 기본 테두리 불일치 방지) */
const requestAccountTextareaClass =
  'border-input bg-background ring-offset-background placeholder:text-muted-foreground focus-visible:ring-ring min-h-[72px] w-full resize-y rounded-md border px-3 py-2 text-sm file:border-0 file:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

const inputCompactClass =
  'h-10 rounded-lg border-slate-200/90 shadow-sm transition-shadow focus-visible:border-sky-300/80';

const selectClass = cn(FILTER_CONTROL_CLASS, 'mt-1');

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function defaultValidFromLocal(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function defaultValidUntilLocal(): string {
  const d = new Date(9999, 11, 31, 9, 0, 0, 0);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

/** 비로그인 계정 신청 (`/request-account`) */
export function RequestAccountPage() {
  const { push: toast } = useToast();
  const router = useRouter();
  const [submitPhase, setSubmitPhase] = useState<
    'idle' | 'confirming' | 'sending'
  >('idle');

  const rolesQuery = useQuery({
    queryKey: ['public-account-request-meta-roles'],
    queryFn: () =>
      apiFetchJson<AdminUserRoleOption[]>(
        '/api/public/account-requests/meta/roles',
      ),
  });
  const deptQuery = useQuery({
    queryKey: ['public-account-request-meta-departments'],
    queryFn: () =>
      apiFetchJson<AdminDepartmentOption[]>(
        '/api/public/account-requests/meta/departments',
      ),
  });
  const groupsQuery = useQuery({
    queryKey: ['public-account-request-meta-tenant-groups'],
    queryFn: () =>
      apiFetchJson<AdminGroupOption[]>(
        '/api/public/account-requests/meta/tenant-groups',
      ),
  });

  const form = useForm<PublicAccountRequestFormValues>({
    resolver: zodResolver(publicAccountRequestFormSchema),
    defaultValues: {
      requestedUserid: '',
      username: '',
      email: '',
      phone: '',
      reason: '',
      roleId: '',
      departmentId: 0,
      // 현재 시각 기본값은 마운트 후 effect에서 채운다. SSR(서버 타임존)과
      // 클라이언트(사용자 타임존)의 시각이 달라 hydration mismatch가 된다.
      validFrom: '',
      validUntil: defaultValidUntilLocal(),
      groupIds: [],
      defaultGroupId: null,
    },
  });

  useEffect(() => {
    if (!form.getValues('validFrom')) {
      form.setValue('validFrom', defaultValidFromLocal());
    }
    // 마운트 시 1회만 기본값을 채운다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleGroup = (groupId: number, checked: boolean) => {
    const prev = form.getValues('groupIds');
    const nextIds = checked
      ? [...prev, groupId]
      : prev.filter((id) => id !== groupId);
    const dedup = Array.from(new Set(nextIds));
    let nextDefault = form.getValues('defaultGroupId');
    if (nextDefault == null || !dedup.includes(nextDefault)) {
      nextDefault = dedup.length > 0 ? dedup[0] : null;
    }
    form.setValue('groupIds', dedup, {
      shouldValidate: true,
      shouldDirty: true,
    });
    form.setValue('defaultGroupId', nextDefault, { shouldValidate: true });
  };

  const onSubmit = form.handleSubmit(async (values) => {
    setSubmitPhase('confirming');
    const ok = await confirmAction(
      '계정 신청을 제출하시겠습니까?\n입력하신 정보로 관리자 검토가 진행됩니다.',
    );
    if (!ok) {
      setSubmitPhase('idle');
      return;
    }
    setSubmitPhase('sending');
    const payload: Record<string, unknown> = {
      requestedUserid: values.requestedUserid.trim(),
      username: values.username.trim(),
      email: values.email.trim(),
      phone: values.phone.trim(),
      reason: values.reason.trim(),
      roleId: values.roleId,
    };
    if (values.departmentId > 0) {
      payload.departmentId = values.departmentId;
    }
    const vfRaw = values.validFrom?.trim() ?? '';
    if (vfRaw.length > 0) {
      payload.validFrom = new Date(vfRaw).toISOString();
    }
    const vuRaw = values.validUntil?.trim() ?? '';
    if (vuRaw.length > 0) {
      payload.validUntil = new Date(vuRaw).toISOString();
    }
    if (values.groupIds.length > 0) {
      payload.groupIds = values.groupIds;
      if (values.defaultGroupId != null) {
        payload.defaultGroupId = values.defaultGroupId;
      }
    }
    try {
      const json = await apiFetchJson<{ id: number }>(
        '/api/public/account-requests',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      if (!json.success) {
        toast({
          title: json.message ?? '신청에 실패했습니다.',
          variant: 'destructive',
        });
        return;
      }
      toast({ title: '신청이 접수되었습니다.', variant: 'success' });
      router.push('/login');
    } catch {
      toast({ title: '신청 중 오류가 발생했습니다.', variant: 'destructive' });
    } finally {
      setSubmitPhase('idle');
    }
  });

  const roleOptions = rolesQuery.data?.success ? rolesQuery.data.data : null;
  const deptOptions = deptQuery.data?.success ? deptQuery.data.data : null;
  const tenantGroups = groupsQuery.data?.success ? groupsQuery.data.data : null;

  const groupIds = form.watch('groupIds');
  const defaultGroupId = form.watch('defaultGroupId');

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-slate-100">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_85%_55%_at_50%_-8%,rgba(245,158,11,0.16),transparent_52%),radial-gradient(ellipse_70%_45%_at_100%_15%,rgba(228,87,46,0.10),transparent_48%),linear-gradient(180deg,#F7F2E9_0%,#EFE7D8_100%)]"
        aria-hidden
      />
      <div className="relative mx-auto flex min-h-[100dvh] max-w-3xl flex-col justify-center px-4 py-6 sm:px-6 sm:py-8">
        <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_22px_50px_-12px_rgba(15,23,42,0.18)]">
          <div
            className="h-1.5 bg-gradient-to-r from-amber-600 to-amber-400"
            aria-hidden
          />
          <div className="px-5 py-5 sm:px-7 sm:py-6">
            <div className="border-b border-slate-100 pb-3 sm:pb-4">
              <p className="text-[11px] font-semibold tracking-wide text-sky-700/90">
                SUNSET CMS
              </p>
              <PageTitle
                title="계정 신청"
                description="관리자 검토 후 이메일로 안내됩니다. 이미 등록된 ID·이메일은 사용할 수 없습니다."
                className="mt-1"
                descriptionClassName="mt-1.5 leading-snug text-slate-600"
              />
            </div>

            {/* zod 검증 메시지를 일관되게 보여주기 위해 브라우저 기본 검증(type=email 등)은 끈다. */}
            <form
              className="mt-4 grid grid-cols-1 gap-x-5 gap-y-3.5 sm:grid-cols-2 sm:gap-y-4"
              onSubmit={onSubmit}
              noValidate
            >
              <div className="space-y-1 sm:min-w-0">
                <FieldLabel
                  htmlFor="ra-userid"
                  required
                  className="text-sm font-medium text-slate-700"
                >
                  사용자ID
                </FieldLabel>
                <Input
                  id="ra-userid"
                  autoComplete="username"
                  inputMode="text"
                  spellCheck={false}
                  className={inputCompactClass}
                  {...form.register('requestedUserid', {
                    onChange: (e) => {
                      form.setValue(
                        'requestedUserid',
                        sanitizeUserIdInput(e.target.value),
                        {
                          shouldValidate: true,
                          shouldDirty: true,
                        },
                      );
                    },
                  })}
                />
                {form.formState.errors.requestedUserid ? (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.requestedUserid.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1 sm:min-w-0">
                <FieldLabel
                  htmlFor="ra-username"
                  required
                  className="text-sm font-medium text-slate-700"
                >
                  사용자명
                </FieldLabel>
                <Input
                  id="ra-username"
                  autoComplete="name"
                  className={inputCompactClass}
                  {...form.register('username')}
                />
                {form.formState.errors.username ? (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.username.message}
                  </p>
                ) : (
                  <p className="text-xs text-slate-500">
                    글자, 숫자, 공백, . _ &apos; - 만 사용할 수 있습니다.
                  </p>
                )}
              </div>
              <div className="space-y-1 sm:min-w-0">
                <FieldLabel
                  htmlFor="ra-email"
                  required
                  className="text-sm font-medium text-slate-700"
                >
                  이메일
                </FieldLabel>
                <Input
                  id="ra-email"
                  type="email"
                  autoComplete="email"
                  inputMode="email"
                  spellCheck={false}
                  className={inputCompactClass}
                  {...form.register('email')}
                />
                {form.formState.errors.email ? (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.email.message}
                  </p>
                ) : null}
              </div>
              <div className="space-y-1 sm:min-w-0">
                <FieldLabel
                  htmlFor="ra-phone"
                  required
                  className="text-sm font-medium text-slate-700"
                >
                  전화번호
                </FieldLabel>
                <Input
                  id="ra-phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  spellCheck={false}
                  placeholder="예: 010-1234-5678"
                  className={inputCompactClass}
                  {...form.register('phone', {
                    onChange: (e) => {
                      form.setValue(
                        'phone',
                        sanitizePhoneInput(e.target.value),
                        {
                          shouldValidate: true,
                          shouldDirty: true,
                        },
                      );
                    },
                  })}
                />
                {form.formState.errors.phone ? (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.phone.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1 sm:min-w-0">
                <FieldLabel
                  htmlFor="ra-role"
                  required
                  className="text-sm font-medium text-slate-700"
                >
                  역할
                </FieldLabel>
                <Select
                  id="ra-role"
                  className={selectClass}
                  data-skip-enter-search="true"
                  {...form.register('roleId')}
                >
                  <option value="">선택</option>
                  {(roleOptions ?? []).map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.label} ({r.name})
                    </option>
                  ))}
                </Select>
                {rolesQuery.isError ? (
                  <p className="text-xs text-amber-700">
                    역할 목록을 불러오지 못했습니다. 새로고침 후 다시
                    시도하세요.
                  </p>
                ) : null}
                {form.formState.errors.roleId ? (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.roleId.message}
                  </p>
                ) : null}
              </div>

              <div className="space-y-1 sm:min-w-0">
                <FieldLabel
                  htmlFor="ra-dept"
                  required={false}
                  className="text-sm font-medium text-slate-700"
                >
                  부서
                </FieldLabel>
                <Select
                  id="ra-dept"
                  className={selectClass}
                  data-skip-enter-search="true"
                  {...form.register('departmentId', { valueAsNumber: true })}
                >
                  <option value={0}>(미지정)</option>
                  {(deptOptions ?? []).map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-2 rounded-lg border border-slate-200 p-3 sm:col-span-2">
                <p className="pl-[1.125rem] text-sm font-medium text-slate-700">
                  그룹 멤버십
                </p>
                <p className="pl-[1.125rem] text-xs text-slate-500">
                  복수 선택 가능, 기본 그룹 1개를 지정합니다.
                </p>
                <div className="space-y-2">
                  {(tenantGroups ?? []).map((g) => {
                    const checked = groupIds.includes(g.id);
                    return (
                      <label
                        key={g.id}
                        className="flex items-center gap-2 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => toggleGroup(g.id, e.target.checked)}
                        />
                        <span className="font-mono text-xs text-slate-500">
                          {g.code}
                        </span>
                        <span>{g.name}</span>
                        {checked ? (
                          <input
                            type="radio"
                            name="default-group-request"
                            className="ml-3"
                            checked={defaultGroupId === g.id}
                            onChange={() =>
                              form.setValue('defaultGroupId', g.id, {
                                shouldValidate: true,
                              })
                            }
                          />
                        ) : null}
                        {checked ? (
                          <span className="text-xs text-slate-500">기본</span>
                        ) : null}
                      </label>
                    );
                  })}
                </div>
                {form.formState.errors.defaultGroupId ? (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.defaultGroupId.message}
                  </p>
                ) : null}
              </div>

              <div className="sm:col-span-2 sm:grid sm:grid-cols-2 sm:gap-4">
                <DatetimeLocalField
                  label="계정 유효 시작"
                  value={form.watch('validFrom') ?? ''}
                  onChange={(v) =>
                    form.setValue('validFrom', v, { shouldValidate: true })
                  }
                  timePreset="start"
                  required
                  showClear={false}
                  labelClassName="gap-1.5 text-sm"
                  labelSpanClassName="font-medium text-slate-700"
                />
                <DatetimeLocalField
                  label="계정 유효 종료"
                  value={form.watch('validUntil') ?? ''}
                  onChange={(v) => {
                    const next =
                      v.trim().length > 0 ? v : defaultValidUntilLocal();
                    form.setValue('validUntil', next, { shouldValidate: true });
                  }}
                  timePreset="end"
                  required
                  showClear={false}
                  labelClassName="gap-1.5 text-sm"
                  labelSpanClassName="font-medium text-slate-700"
                />
              </div>
              {form.formState.errors.validFrom?.message ? (
                <p className="text-xs text-red-600 sm:col-span-2">
                  {form.formState.errors.validFrom.message}
                </p>
              ) : null}
              {form.formState.errors.validUntil?.message ? (
                <p className="text-xs text-red-600 sm:col-span-2">
                  {form.formState.errors.validUntil.message}
                </p>
              ) : null}
              <p className="text-xs text-slate-500 sm:col-span-2">
                기본값은 시작·현재 시각, 종료·9999-12-31(무기한에 가깝게)입니다.
                필요 시 조정하세요.
              </p>

              <div className="space-y-1 sm:col-span-2">
                <FieldLabel
                  htmlFor="ra-reason"
                  required
                  className="text-sm font-medium text-slate-700"
                >
                  신청 사유
                </FieldLabel>
                <textarea
                  id="ra-reason"
                  className={cn(
                    requestAccountTextareaClass,
                    'rounded-lg border-slate-200/90 shadow-sm transition-shadow focus-visible:border-sky-300/80',
                  )}
                  placeholder="업무 목적·소속 등 신청 사유를 간단히 적어 주세요."
                  spellCheck
                  {...form.register('reason', {
                    onChange: (e) => {
                      const v = e.target.value.replaceAll(
                        /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,
                        '',
                      );
                      form.setValue('reason', v, {
                        shouldValidate: true,
                        shouldDirty: true,
                      });
                    },
                  })}
                />
                {form.formState.errors.reason ? (
                  <p className="text-xs text-red-600">
                    {form.formState.errors.reason.message}
                  </p>
                ) : null}
              </div>
              <div className="pt-0.5 sm:col-span-2">
                <Button
                  type="submit"
                  className="h-10 w-full rounded-lg bg-gradient-to-r from-sky-600 to-indigo-600 text-sm font-semibold text-white shadow-md shadow-sky-900/15 transition hover:from-sky-500 hover:to-indigo-500"
                  disabled={submitPhase !== 'idle'}
                >
                  {submitPhase === 'sending' ? '전송 중…' : '신청하기'}
                </Button>
              </div>
            </form>

            <div className="mt-4 border-t border-slate-100 pt-4">
              <Button
                asChild
                variant="outline"
                size="sm"
                className="h-10 w-full rounded-lg border-slate-300/90 bg-slate-50/80 px-5 text-xs text-slate-700 shadow-sm hover:bg-slate-100"
              >
                <Link
                  href="/login"
                  className="inline-flex items-center justify-center gap-1.5 no-underline"
                >
                  로그인으로 돌아가기
                </Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
