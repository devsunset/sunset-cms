'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';

import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import type { AccountRequestDetail } from '@/features/system/request/types';
import type { AdminDepartmentOption, AdminGroupOption, AdminUserRoleOption } from '@/features/system/user/types';
import { FieldLabel, FormFieldLabel } from '@/shared/components/field-label';
import { DatetimeLocalField, FILTER_CONTROL_CLASS } from '@/shared/components/FilterControls';
import { ReadonlyStat } from '@/shared/components/ReadonlyStat';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { confirmAction } from '@/shared/lib/confirm-action';
import { codeLabel } from '@/shared/lib/status-labels';

import { apiFetchJson } from '@sunset/api-common';
import { Button, cn, formatDateTimeDisplay,Input, Select } from '@sunset/ui';

const selectClass = cn(FILTER_CONTROL_CLASS, 'mt-1');
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

type AccountRequestDetailPageProps = Readonly<{
  id: number;
}>;

/** groupIds가 숫자 배열이 아닌 객체 배열로 와도 id·표시명을 뽑는다([object Object] 방지) */
function normalizeGroupRef(raw: unknown): { id: number | null; label: string | null } {
  if (typeof raw === 'number' && Number.isFinite(raw)) return { id: raw, label: null };
  if (typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(Number(raw))) {
    return { id: Number(raw), label: null };
  }
  if (raw != null && typeof raw === 'object') {
    const rec = raw as Record<string, unknown>;
    const idRaw = rec.groupId ?? rec.id;
    const id = typeof idRaw === 'number' ? idRaw : Number(idRaw);
    let code = '';
    if (typeof rec.groupCode === 'string') {
      code = rec.groupCode;
    } else if (typeof rec.code === 'string') {
      code = rec.code;
    }
    let name = '';
    if (typeof rec.groupName === 'string') {
      name = rec.groupName;
    } else if (typeof rec.name === 'string') {
      name = rec.name;
    }
    const label = [code, name].filter((v) => v.trim() !== '').join(' ');
    return { id: Number.isFinite(id) ? id : null, label: label === '' ? null : label };
  }
  return { id: null, label: null };
}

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

type AccountRequestDetailReadonlyCardProps = Readonly<{
  detail: AccountRequestDetail;
  departmentDisplay: string;
  groupLabels: string;
  tenantGroups: AdminGroupOption[];
}>;

function AccountRequestDetailReadonlyCard({
  detail,
  departmentDisplay,
  groupLabels,
  tenantGroups,
}: AccountRequestDetailReadonlyCardProps) {
  const defaultGroupDisplay =
    detail.defaultGroupId == null
      ? '—'
      : (tenantGroups.find((g) => g.id === detail.defaultGroupId)?.code ?? String(detail.defaultGroupId));

  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-gradient-to-b from-slate-50/95 to-slate-100/40 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-600">
          읽기 전용
        </span>
        <h2 className="text-sm font-semibold text-slate-800">신청 내용</h2>
      </div>
      <p className="mb-4 text-xs leading-relaxed text-slate-600">
        서버에 저장된 신청 내용입니다. 승인 시 아래 “입력·관리” 영역에서 값을 조정할 수 있습니다.
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <ReadonlyStat label="상태" value={codeLabel(detail.status)} />
        <ReadonlyStat label="사용자ID" value={detail.requestedUserid} />
        <ReadonlyStat label="사용자명" value={detail.username ?? '—'} />
        <ReadonlyStat label="이메일" value={detail.email} />
        <ReadonlyStat label="전화번호" value={detail.phone ?? '—'} />
        <ReadonlyStat
          label="역할"
          value={
            detail.requestedRoleLabel == null || detail.requestedRoleName == null
              ? '—'
              : `${detail.requestedRoleLabel} (${detail.requestedRoleName})`
          }
        />
        <ReadonlyStat label="부서" value={departmentDisplay} />
        <ReadonlyStat
          label="계정 유효 시작"
          value={detail.validFrom == null ? '—' : formatDateTimeDisplay(detail.validFrom)}
        />
        <ReadonlyStat
          label="계정 유효 종료"
          value={detail.validUntil == null ? '—' : formatDateTimeDisplay(detail.validUntil)}
        />
        <ReadonlyStat label="그룹 멤버십" value={groupLabels} />
        <ReadonlyStat label="기본 그룹" value={defaultGroupDisplay} />
        <ReadonlyStat label="신청일시" value={formatDateTimeDisplay(detail.createdAt)} />
        <ReadonlyStat label="처리일시" value={formatDateTimeDisplay(detail.processedAt)} />
        <ReadonlyStat label="처리자" value={detail.processedByUserid ?? '—'} />
        <ReadonlyStat label="생성 사용자 ID" value={detail.createdUserId == null ? '—' : String(detail.createdUserId)} />
      </div>
      <div className="mt-4">
        <FieldLabel required={false} className="text-sm font-medium text-slate-700">
          신청 사유
        </FieldLabel>
        <p className="mt-1 whitespace-pre-wrap rounded-md border border-slate-100 bg-slate-50/80 p-2 text-sm text-slate-800">
          {detail.reason ?? '—'}
        </p>
      </div>
      {(detail.rejectReason?.length ?? 0) > 0 ? (
        <div className="mt-4">
          <FieldLabel required={false} className="text-sm font-medium text-slate-700">
            거절 사유
          </FieldLabel>
          <p className="mt-1 whitespace-pre-wrap rounded-md border border-red-100 bg-red-50/50 p-2 text-sm text-slate-800">
            {detail.rejectReason}
          </p>
        </div>
      ) : null}
    </div>
  );
}

type AccountRequestDetailApproveCardProps = Readonly<{
  roleId: string;
  setRoleId: (v: string) => void;
  departmentId: string;
  setDepartmentId: (v: string) => void;
  validFrom: string;
  setValidFrom: (v: string) => void;
  validUntil: string;
  setValidUntil: (v: string) => void;
  groupIds: number[];
  defaultGroupId: number | null;
  setDefaultGroupId: (v: number | null) => void;
  toggleGroup: (groupId: number, checked: boolean) => void;
  rejectReason: string;
  setRejectReason: (v: string) => void;
  roleOptions: AdminUserRoleOption[];
  deptOptions: AdminDepartmentOption[];
  tenantGroups: AdminGroupOption[];
  approveMutation: { isPending: boolean };
  rejectMutation: { isPending: boolean };
  onApprove: () => Promise<void>;
  onReject: () => Promise<void>;
}>;

function AccountRequestDetailApproveCard({
  roleId,
  setRoleId,
  departmentId,
  setDepartmentId,
  validFrom,
  setValidFrom,
  validUntil,
  setValidUntil,
  groupIds,
  defaultGroupId,
  setDefaultGroupId,
  toggleGroup,
  rejectReason,
  setRejectReason,
  roleOptions,
  deptOptions,
  tenantGroups,
  approveMutation,
  rejectMutation,
  onApprove,
  onReject,
}: AccountRequestDetailApproveCardProps) {
  return (
    <div className="space-y-8 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:p-6">
      <section className="space-y-4">
        <header className="border-b border-slate-200 pb-3">
          <h2 className="text-sm font-semibold text-slate-900">입력·관리</h2>
          <p className="mt-1 text-xs text-slate-500">신청 내용을 수정한 뒤 승인하거나 거절할 수 있습니다.</p>
        </header>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="flex flex-col gap-1" htmlFor="ar-role">
              <FormFieldLabel required className="text-sm font-medium text-slate-700">
                역할
              </FormFieldLabel>
              <Select
                id="ar-role"
                className={selectClass}
                value={roleId}
                onChange={(e) => setRoleId(e.target.value)}
                data-skip-enter-search="true"
              >
                <option value="">선택</option>
                {roleOptions.map((r) => (
                  <option key={r.id} value={String(r.id)}>
                    {r.label} ({r.name})
                  </option>
                ))}
              </Select>
            </label>
          </div>

          <div>
            <label className="flex flex-col gap-1" htmlFor="ar-dept">
              <FormFieldLabel required={false} className="text-sm font-medium text-slate-700">
                부서
              </FormFieldLabel>
              <Select
                id="ar-dept"
                className={selectClass}
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                data-skip-enter-search="true"
              >
                <option value="">없음</option>
                {deptOptions.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </div>

        <div className="space-y-2 rounded-lg border border-dashed border-slate-300 bg-slate-50/80 p-3">
          <p className="text-sm font-medium text-slate-700">그룹 멤버십</p>
          <p className="text-xs text-slate-500">복수 선택 가능, 기본 그룹 1개를 지정합니다.</p>
          <div className="space-y-2">
            {tenantGroups.map((g) => {
              const checked = groupIds.includes(g.id);
              return (
                <label key={g.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={checked} onChange={(e) => toggleGroup(g.id, e.target.checked)} />
                  <span className="font-mono text-xs text-slate-500">{g.code}</span>
                  <span>{g.name}</span>
                  {checked ? (
                    <input
                      type="radio"
                      name="default-group-approve"
                      className="ml-3"
                      checked={defaultGroupId === g.id}
                      onChange={() => setDefaultGroupId(g.id)}
                    />
                  ) : null}
                  {checked ? <span className="text-xs text-slate-500">기본</span> : null}
                </label>
              );
            })}
          </div>
        </div>

        <div className="sm:grid sm:grid-cols-2 sm:gap-4">
          <DatetimeLocalField
            label="계정 유효 시작"
            required
            showClear={false}
            value={validFrom}
            onChange={(v) => setValidFrom(v)}
            timePreset="start"
            labelClassName="gap-1.5 text-sm"
            labelSpanClassName="font-medium text-slate-700"
          />
          <DatetimeLocalField
            label="계정 유효 종료"
            required
            showClear={false}
            value={validUntil}
            onChange={(v) => setValidUntil(v)}
            timePreset="end"
            labelClassName="gap-1.5 text-sm"
            labelSpanClassName="font-medium text-slate-700"
          />
        </div>

        <p className="text-xs text-slate-500">이메일이 있으면 임시 비밀번호가 발급되며, 최초 로그인 시 변경이 필요합니다.</p>

        <div className="space-y-1.5 rounded-lg border border-slate-200 bg-white p-3">
          <h3 className="text-sm font-semibold text-slate-900">거절</h3>
          <FieldLabel htmlFor="ar-reject" required={false} className="text-sm font-medium text-slate-700">
            거절 사유 (선택)
          </FieldLabel>
          <Input
            id="ar-reject"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="사유를 입력하세요"
          />
        </div>
      </section>

      <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
        <Button
          type="button"
          variant="outline"
          className="rounded-lg border-red-200 text-red-700 hover:bg-red-50"
          onClick={() => void onReject()}
          disabled={rejectMutation.isPending}
        >
          거절
        </Button>
        <Button
          type="button"
          className="rounded-lg"
          onClick={() => void onApprove()}
          disabled={approveMutation.isPending}
        >
          승인
        </Button>
      </div>
    </div>
  );
}

export default function AccountRequestDetailPage({ id }: AccountRequestDetailPageProps) {
  const router = useRouter();
  const { push: toast } = useToast();
  const { session } = useRbacSession();
  const canUpdate = canPermission(session, 'ACCOUNT_REQUEST', 'UPDATE');
  const queryClient = useQueryClient();

  const [roleId, setRoleId] = useState<string>('');
  const [departmentId, setDepartmentId] = useState<string>('');
  const [validFrom, setValidFrom] = useState('');
  const [validUntil, setValidUntil] = useState('');
  const [groupIds, setGroupIds] = useState<number[]>([]);
  const [defaultGroupId, setDefaultGroupId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const detailQuery = useQuery({
    queryKey: ['account-request', id],
    queryFn: () => apiFetchJson<AccountRequestDetail>(`/api/admin/system/requests/${id}`),
  });

  const rolesQuery = useQuery({
    queryKey: ['account-request-meta-roles'],
    queryFn: () => apiFetchJson<AdminUserRoleOption[]>(`/api/admin/system/requests/meta/roles`),
    enabled: canUpdate && detailQuery.data?.success && detailQuery.data.data?.status === 'PENDING',
  });

  const deptQuery = useQuery({
    queryKey: ['account-request-meta-departments'],
    queryFn: () => apiFetchJson<AdminDepartmentOption[]>(`/api/admin/system/requests/meta/departments`),
    enabled: detailQuery.data?.success === true && detailQuery.data.data != null,
  });

  const tenantGroupsQuery = useQuery({
    queryKey: ['public-account-request-meta-tenant-groups'],
    queryFn: () => apiFetchJson<AdminGroupOption[]>('/api/public/account-requests/meta/tenant-groups'),
    enabled: detailQuery.data?.success === true && detailQuery.data.data != null,
  });

  const detail = detailQuery.data?.success ? detailQuery.data.data : null;

  const approveMutation = useMutation({
    mutationFn: async () => {
      const rid = roleId.trim();
      if (rid.length === 0) {
        throw new Error('역할을 선택하세요.');
      }
      const dept = departmentId.trim().length > 0 ? Number(departmentId) : undefined;
      const body: Record<string, unknown> = { roleId: rid };
      if (dept != null && Number.isFinite(dept) && dept > 0) {
        body.departmentId = dept;
      }
      if (validFrom.trim().length > 0) {
        body.validFrom = new Date(validFrom).toISOString();
      }
      if (validUntil.trim().length > 0) {
        body.validUntil = new Date(validUntil).toISOString();
      }
      if (groupIds.length > 0 && defaultGroupId == null) {
        throw new Error('기본 그룹을 선택하세요.');
      }
      body.groupIds = groupIds;
      if (defaultGroupId != null) {
        body.defaultGroupId = defaultGroupId;
      }
      return apiFetchJson<null>(`/api/admin/system/requests/${id}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    },
    onSuccess: async () => {
      toast({ title: '승인되었습니다.', variant: 'success' });
      await queryClient.invalidateQueries({ queryKey: ['account-request', id] });
      await queryClient.invalidateQueries({ queryKey: ['account-requests'] });
    },
    onError: (e: Error) => {
      toast({ title: e.message ?? '승인에 실패했습니다.', variant: 'destructive' });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async () => {
      return apiFetchJson<null>(`/api/admin/system/requests/${id}/reject`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rejectReason: rejectReason.trim().length > 0 ? rejectReason.trim() : null }),
      });
    },
    onSuccess: async () => {
      toast({ title: '거절 처리되었습니다.', variant: 'success' });
      setRejectReason('');
      await queryClient.invalidateQueries({ queryKey: ['account-request', id] });
      await queryClient.invalidateQueries({ queryKey: ['account-requests'] });
    },
    onError: (e: Error) => {
      toast({ title: e.message ?? '거절에 실패했습니다.', variant: 'destructive' });
    },
  });

  const onApprove = useCallback(async () => {
    if (!canUpdate) {
      return;
    }
    const ok = await confirmAction('신청 내용을 반영해 계정을 생성하고 승인합니다. 계속하시겠습니까?');
    if (ok) {
      approveMutation.mutate();
    }
  }, [approveMutation, canUpdate]);

  const onReject = useCallback(async () => {
    if (!canUpdate) {
      return;
    }
    const ok = await confirmAction('이 신청을 거절합니다. 계속하시겠습니까?');
    if (ok) {
      rejectMutation.mutate();
    }
  }, [canUpdate, rejectMutation]);

  useEffect(() => {
    if (detailQuery.isError) {
      toast({ title: '신청 정보를 불러오지 못했습니다.', variant: 'destructive' });
    }
  }, [detailQuery.isError, toast]);

  useEffect(() => {
    if (detail?.status === 'PENDING') {
      setRoleId(detail.requestedRoleId == null ? '' : String(detail.requestedRoleId));
      setDepartmentId(detail.departmentId == null ? '' : String(detail.departmentId));
      setValidFrom(toDatetimeLocalValue(detail.validFrom));
      setValidUntil(toDatetimeLocalValue(detail.validUntil));
      setGroupIds(
        (detail.groupIds ?? [])
          .map((g) => normalizeGroupRef(g).id)
          .filter((id): id is number => id != null),
      );
      setDefaultGroupId(detail.defaultGroupId ?? null);
    }
  }, [detail]);

  const roleOptions = useMemo(() => {
    const rows = rolesQuery.data?.success ? rolesQuery.data.data : null;
    return rows ?? [];
  }, [rolesQuery.data]);

  const deptOptions = useMemo(() => {
    const rows = deptQuery.data?.success ? deptQuery.data.data : null;
    return rows ?? [];
  }, [deptQuery.data]);

  const tenantGroups = useMemo(() => {
    const rows = tenantGroupsQuery.data?.success ? tenantGroupsQuery.data.data : null;
    return rows ?? [];
  }, [tenantGroupsQuery.data]);

  const departmentDisplay = useMemo(() => {
    if (detail?.departmentId == null) {
      return '—';
    }
    const d = deptOptions.find((x) => x.id === detail.departmentId);
    return d == null ? String(detail.departmentId) : `${d.name} (${d.code})`;
  }, [detail, deptOptions]);

  const groupLabels = useMemo(() => {
    if (detail != null && (detail.groupIds?.length ?? 0) > 0) {
      const names = (detail.groupIds ?? []).map((raw) => {
        const ref = normalizeGroupRef(raw);
        const g = ref.id == null ? undefined : tenantGroups.find((t) => t.id === ref.id);
        if (g != null) return `${g.code} ${g.name}`;
        if (ref.label != null) return ref.label;
        return ref.id == null ? '—' : String(ref.id);
      });
      return names.join(', ');
    }
    return '—';
  }, [detail, tenantGroups]);

  const toggleGroup = (groupId: number, checked: boolean) => {
    setGroupIds((prev) => {
      const nextIds = checked ? [...prev, groupId] : prev.filter((x) => x !== groupId);
      const dedup = Array.from(new Set(nextIds));
      setDefaultGroupId((d) => {
        if (d != null && dedup.includes(d)) {
          return d;
        }
        if (dedup.length > 0) {
          return dedup[0];
        }
        return null;
      });
      return dedup;
    });
  };

  const pending = detail?.status === 'PENDING';

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 p-4 md:p-6">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">계정 신청 정보</h2>
            <p className="mt-1 text-xs text-slate-500">
              #{id} 신청을 확인·승인·거절합니다.
            </p>
          </div>
          <Button type="button" variant="outline" className="rounded-lg" onClick={() => router.push('/admin/system/requests')}>
            ← 목록
          </Button>
        </div>
      </div>

      {detailQuery.isLoading ? <p className="text-sm text-slate-500">불러오는 중...</p> : null}

      {detail ? (
        <AccountRequestDetailReadonlyCard
          detail={detail}
          departmentDisplay={departmentDisplay}
          groupLabels={groupLabels}
          tenantGroups={tenantGroups}
        />
      ) : null}

      {detail && pending && canUpdate ? (
        <AccountRequestDetailApproveCard
          roleId={roleId}
          setRoleId={setRoleId}
          departmentId={departmentId}
          setDepartmentId={setDepartmentId}
          validFrom={validFrom}
          setValidFrom={setValidFrom}
          validUntil={validUntil}
          setValidUntil={setValidUntil}
          groupIds={groupIds}
          defaultGroupId={defaultGroupId}
          setDefaultGroupId={setDefaultGroupId}
          toggleGroup={toggleGroup}
          rejectReason={rejectReason}
          setRejectReason={setRejectReason}
          roleOptions={roleOptions}
          deptOptions={deptOptions}
          tenantGroups={tenantGroups}
          approveMutation={approveMutation}
          rejectMutation={rejectMutation}
          onApprove={onApprove}
          onReject={onReject}
        />
      ) : null}
    </div>
  );
}

