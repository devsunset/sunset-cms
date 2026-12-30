'use client';

import { useEffect, useMemo, useState } from 'react';

import { PermissionGate } from '@/features/system/rbac/components/PermissionGate';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import type { AdminUserResponse } from '@/features/system/user/types';
import { ModalShell } from '@/shared/components/ModalShell';
import { SystemDataTable } from '@/shared/components/SystemDataTable';
import { useToast } from '@/shared/components/toast/ToastProvider';
import {
  IconPlus,
  IconSave,
  IconSearch,
  IconTrash,
  IconX,
} from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { apiFetchJson } from '@sunset/api-common';
import {
  Button,
  cn,
  ErrorState,
  Input,
  PanelSkeleton,
  Select,
} from '@sunset/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

type ApprovalRule = 'ALL' | 'ANY';

type ApprovalLineMeResponse = Readonly<{
  approvalLineId: number | null;
  scopeType: string;
  stages: ReadonlyArray<{
    stageNo: number;
    rule: ApprovalRule;
    approvers: ReadonlyArray<{
      userId: string;
      username: string | null;
    }>;
  }>;
}>;

type ApprovalLineStageDraft = {
  stageNo: number;
  rule: ApprovalRule;
  approvers: Array<{ userId: string; username: string | null }>;
};

type PickedUser = Readonly<{ userId: string; username: string }>;

type SearchResultResponse<T> = Readonly<{
  total: number;
  page: number;
  size: number;
  items: readonly T[];
}>;

function normalizeRule(v: string): ApprovalRule {
  const t = v.trim().toUpperCase();
  return t === 'ANY' ? 'ANY' : 'ALL';
}

function buildInitialStages(
  dto: ApprovalLineMeResponse | null,
): ApprovalLineStageDraft[] {
  if (dto == null || dto.stages.length === 0) {
    return [{ stageNo: 1, rule: 'ALL', approvers: [] }];
  }
  return dto.stages.map((s) => ({
    stageNo: s.stageNo,
    rule: normalizeRule(s.rule),
    approvers: [...s.approvers],
  }));
}

function addApproverToStages(
  prev: readonly ApprovalLineStageDraft[],
  stageIdx: number,
  u: PickedUser,
): ApprovalLineStageDraft[] {
  return prev.map((s, i) => {
    if (i !== stageIdx) return s;
    if (s.approvers.some((a) => a.userId === u.userId)) return s;
    return {
      ...s,
      approvers: [...s.approvers, { userId: u.userId, username: u.username }],
    };
  });
}

function removeApproverFromStages(
  prev: readonly ApprovalLineStageDraft[],
  stageIdx: number,
  userId: string,
): ApprovalLineStageDraft[] {
  return prev.map((s, i) =>
    i === stageIdx
      ? { ...s, approvers: s.approvers.filter((a) => a.userId !== userId) }
      : s,
  );
}

function setRuleInStages(
  prev: readonly ApprovalLineStageDraft[],
  stageIdx: number,
  rule: ApprovalRule,
): ApprovalLineStageDraft[] {
  return prev.map((s, i) => (i === stageIdx ? { ...s, rule } : s));
}

function StageRuleBadge({ rule }: { readonly rule: ApprovalRule }) {
  const label = rule === 'ANY' ? '1명 승인' : '전원 승인';
  const klass =
    rule === 'ANY'
      ? 'bg-muted text-amber-700 ring-border'
      : 'bg-primary/10 text-primary ring-primary/20';
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ring-1',
        klass,
      )}
    >
      {label}
    </span>
  );
}

function UserPickActionCell({
  user,
  disabled,
  onPick,
}: Readonly<{
  user: AdminUserResponse;
  disabled: boolean;
  onPick: (u: PickedUser) => void;
}>) {
  return (
    <Button
      type="button"
      variant="outline"
      size="sm"
      className="h-6 rounded-md px-2 text-[11px] leading-none"
      disabled={disabled}
      onClick={() =>
        onPick({
          userId: user.userId,
          username: (user.username ?? '').trim() || user.userId,
        })
      }
    >
      {disabled ? '추가됨' : '추가'}
    </Button>
  );
}

function buildUserPickColumns(
  existingUserIds: ReadonlySet<string>,
  onPick: (u: PickedUser) => void,
) {
  return [
    {
      id: 'userId',
      header: '사용자ID',
      size: 160,
      cell: (ctx: any) => ctx.row.original.userId,
    },
    {
      id: 'username',
      header: '사용자명',
      size: 200,
      cell: (ctx: any) => ctx.row.original.username,
    },
    {
      id: 'roleName',
      header: '역할',
      size: 140,
      cell: (ctx: any) => ctx.row.original.roleName ?? '—',
    },
    {
      id: 'pick',
      header: '추가',
      size: 96,
      meta: { align: 'center' as const },
      enableSorting: false,
      cell: (ctx: any) => {
        const row = ctx.row.original as AdminUserResponse;
        const disabled = existingUserIds.has(row.userId);
        return (
          <UserPickActionCell user={row} disabled={disabled} onPick={onPick} />
        );
      },
    },
  ];
}

function ApproverChip({
  a,
  onRemove,
}: Readonly<{
  a: { userId: string; username: string | null };
  onRemove: () => void;
}>) {
  const primary = (a.username ?? '').trim() || (a.userId ?? '').trim();
  const secondary =
    (a.username ?? '').trim() && (a.userId ?? '').trim()
      ? (a.userId ?? '').trim()
      : '';
  const title = secondary.length > 0 ? `${primary} (${secondary})` : primary;
  return (
    <span
      className="inline-flex max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white px-2 py-1 text-[11px] text-slate-700 shadow-sm"
      title={title}
    >
      <span className="min-w-0 truncate">
        <span className="font-semibold">{primary}</span>
        {secondary.length > 0 ? (
          <span className="ml-1 text-slate-500">{secondary}</span>
        ) : null}
      </span>
      <button
        type="button"
        className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
        aria-label="결재자 제거"
        onClick={onRemove}
      >
        <IconX className="h-3.5 w-3.5" />
      </button>
    </span>
  );
}

function UserPickModal({
  open,
  onClose,
  onPick,
  existingUserIds,
}: Readonly<{
  open: boolean;
  onClose: () => void;
  onPick: (u: PickedUser) => void;
  existingUserIds: ReadonlySet<string>;
}>) {
  const { push: toast } = useToast();
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState<readonly AdminUserResponse[]>([]);
  const [error, setError] = useState<string | null>(null);
  const columns = useMemo(
    () => buildUserPickColumns(existingUserIds, onPick),
    [existingUserIds, onPick],
  );

  const runSearch = async () => {
    const t = q.trim();
    if (t.length === 0) {
      setRows([]);
      setError(null);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const sp = new URLSearchParams();
      sp.set('page', '0');
      sp.set('size', '20');
      // userId 또는 username 어느 쪽이든 맞춰 찾기 위해 두 번 조회(간단 구현)
      const tryFetch = async (key: 'userId' | 'username') => {
        const sp2 = new URLSearchParams(sp);
        sp2.set(key, t);
        return await apiFetchJson<SearchResultResponse<AdminUserResponse>>(
          `/api/admin/system/users?${sp2.toString()}`,
        );
      };
      const r1 = await tryFetch('userId');
      const out = r1.success && r1.data ? r1.data.items : [];
      if (out.length === 0) {
        const r2 = await tryFetch('username');
        const out2 = r2.success && r2.data ? r2.data.items : [];
        setRows(out2);
      } else {
        setRows(out);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : '조회 실패');
      toast({
        title: '사용자 조회 실패',
        description: e instanceof Error ? e.message : '요청 실패',
        variant: 'warning',
      });
    } finally {
      setLoading(false);
    }
  };

  if (!open) {
    return null;
  }

  return (
    <ModalShell
      open={open}
      ariaLabelledBy="approver-pick-title"
      onClose={onClose}
      innerClassName="w-[min(100vw-2rem,46rem)] max-w-[calc(100vw-2rem)]"
    >
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
          <div className="min-w-0">
            <h2
              id="approver-pick-title"
              className="truncate text-sm font-semibold text-slate-900"
            >
              결재자 추가
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              사용자ID(로그인) 또는 사용자명으로 검색해 추가하세요.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="shrink-0 rounded-lg"
            onClick={onClose}
          >
            <IconX />
            닫기
          </Button>
        </div>

        <div className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-[12rem] flex-1">
              <IconSearch className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-900 shadow-sm"
                placeholder="예: admin / 관리자"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void runSearch();
                  }
                }}
              />
            </div>
            <Button
              type="button"
              size="sm"
              className="rounded-lg"
              disabled={loading}
              onClick={() => void runSearch()}
            >
              검색
            </Button>
          </div>
          {error ? <p className="mt-2 text-xs text-rose-600">{error}</p> : null}

          <div className="mt-4 overflow-x-auto">
            <SystemDataTable
              data={rows}
              columns={columns as any}
              getRowId={(r) => r.userId}
              loading={loading}
              error={error}
              onRetry={() => void runSearch()}
              emptyLabel="검색 결과가 없습니다."
              emptyDescription="사용자ID 또는 이름의 일부로 검색해 보세요."
            />
          </div>
        </div>
      </div>
    </ModalShell>
  );
}

function InboxApproversPage() {
  const qc = useQueryClient();
  const { push: toast } = useToast();
  const { session } = useRbacSession();
  const canUpdate = canPermission(session, 'CONTENT', 'UPDATE');

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['approval-line', 'me'],
    queryFn: async () => {
      const res = await apiFetchJson<ApprovalLineMeResponse>(
        '/api/admin/content/approval-lines/me',
      );
      if (!res.success) {
        throw new Error(res.message ?? '결재 라인을 불러오지 못했습니다.');
      }
      const body: ApprovalLineMeResponse = res.data ?? {
        approvalLineId: null,
        scopeType: 'USER_DEFAULT',
        stages: [],
      };
      return body;
    },
    staleTime: 0,
  });

  const [stages, setStages] = useState<ApprovalLineStageDraft[]>([]);
  const [dirty, setDirty] = useState(false);
  const [pickOpen, setPickOpen] = useState(false);
  const [pickStageIdx, setPickStageIdx] = useState<number | null>(null);

  // 초기 데이터 → draft seed (첫 로드 1회)
  useEffect(() => {
    if (stages.length === 0 && data != null && dirty === false) {
      setStages(buildInitialStages(data));
    }
    // stages는 의도적으로 제외: seed 이후 사용자 편집을 덮어쓰지 않기 위함
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, dirty]);

  const mutation = useMutation({
    mutationFn: async () => {
      const payload = {
        stages: stages.map((s) => ({
          stageNo: s.stageNo,
          rule: s.rule,
          approverUserIds: s.approvers.map((a) => a.userId),
        })),
      };
      const res = await apiFetchJson<ApprovalLineMeResponse>(
        '/api/admin/content/approval-lines/me',
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        },
      );
      if (!res.success) {
        throw new Error(res.message ?? '저장에 실패했습니다.');
      }
      return res.data ?? null;
    },
    onSuccess: async () => {
      toast({ title: '저장 완료', variant: 'success' });
      setDirty(false);
      await qc.invalidateQueries({ queryKey: ['approval-line', 'me'] });
    },
    onError: (e) => {
      toast({
        title: '저장 실패',
        description: e instanceof Error ? e.message : '요청 실패',
        variant: 'warning',
      });
    },
  });

  const stageIdsSetForPick = useMemo(() => {
    if (pickStageIdx == null) return new Set<string>();
    const s = stages.at(pickStageIdx) ?? null;
    return new Set(s?.approvers.map((a) => a.userId) ?? []);
  }, [pickStageIdx, stages]);

  const addStage = () => {
    setStages((prev) => {
      const nextNo = prev.length + 1;
      return [...prev, { stageNo: nextNo, rule: 'ALL', approvers: [] }];
    });
    setDirty(true);
  };

  const removeStage = (idx: number) => {
    setStages((prev) => {
      const next = prev
        .filter((_, i) => i !== idx)
        .map((s, i) => ({ ...s, stageNo: i + 1 }));
      return next.length > 0
        ? next
        : [{ stageNo: 1, rule: 'ALL', approvers: [] }];
    });
    setDirty(true);
  };

  const openPick = (idx: number) => {
    setPickStageIdx(idx);
    setPickOpen(true);
  };

  const onPickUser = (u: PickedUser) => {
    const idx = pickStageIdx;
    if (idx == null) return;
    setStages((prev) => addApproverToStages(prev, idx, u));
    setDirty(true);
  };

  const removeApprover = (stageIdx: number, userId: string) => {
    setStages((prev) => removeApproverFromStages(prev, stageIdx, userId));
    setDirty(true);
  };

  const setRule = (stageIdx: number, rule: ApprovalRule) => {
    setStages((prev) => setRuleInStages(prev, stageIdx, rule));
    setDirty(true);
  };

  const clientValidationError = useMemo(() => {
    for (const s of stages) {
      if (s.approvers.length === 0) {
        return '각 단계에 결재자를 1명 이상 지정해야 합니다.';
      }
    }
    return null;
  }, [stages]);
  const canSave =
    canUpdate && !mutation.isPending && clientValidationError == null;

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-sm font-semibold text-slate-900">
              나의 결재 라인
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              콘텐츠 화면에서 발행 요청 / 발행 취소 시 현재 설정을 기반으로 결재
              대상이 지정 됩니다.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-9 rounded-lg"
              onClick={addStage}
            >
              <IconPlus />
              단계 추가
            </Button>
            <Button
              type="button"
              size="sm"
              className="h-9 rounded-lg"
              disabled={!canSave}
              onClick={() => {
                void (async () => {
                  const ok = await confirmAction(
                    '결재 라인 변경사항을 저장하시겠습니까?',
                  );
                  if (!ok) {
                    return;
                  }
                  await mutation.mutateAsync();
                })();
              }}
              title={canUpdate ? undefined : '권한이 없습니다.'}
            >
              <IconSave />
              저장
            </Button>
          </div>
        </div>
        {clientValidationError ? (
          <p className="mt-2 text-xs text-rose-600">{clientValidationError}</p>
        ) : null}
        {error ? (
          <div className="mt-3 rounded-xl border border-slate-200/90 bg-white">
            <ErrorState
              compact
              title="결재 라인을 불러오지 못했습니다."
              onRetry={() => void refetch()}
            />
          </div>
        ) : null}
      </div>

      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
          <PanelSkeleton lines={4} />
        </div>
      ) : (
        <div className="space-y-3">
          {stages.map((s, idx) => (
            <div
              key={s.stageNo}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span className="inline-flex h-7 items-center rounded-md bg-slate-900 px-2 text-xs font-semibold text-white">
                    {s.stageNo}단계
                  </span>
                  <StageRuleBadge rule={s.rule} />
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <label
                    className="sr-only"
                    htmlFor={`stage-rule-${s.stageNo}`}
                  >
                    규칙
                  </label>
                  <Select
                    id={`stage-rule-${s.stageNo}`}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-sm"
                    value={s.rule}
                    onChange={(e) =>
                      setRule(idx, normalizeRule(e.target.value))
                    }
                  >
                    <option value="ALL">전원 승인(ALL)</option>
                    <option value="ANY">1명 승인(ANY)</option>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 rounded-lg"
                    onClick={() => openPick(idx)}
                  >
                    <IconPlus />
                    결재자 추가
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-9 rounded-lg text-rose-600 hover:text-rose-700"
                    onClick={() => removeStage(idx)}
                    title="단계 삭제"
                  >
                    <IconTrash />
                    삭제
                  </Button>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {s.approvers.length > 0 ? (
                  s.approvers.map((a) => (
                    <ApproverChip
                      key={a.userId}
                      a={a}
                      onRemove={() => removeApprover(idx, a.userId)}
                    />
                  ))
                ) : (
                  <p className="text-xs text-slate-500">결재자를 추가하세요.</p>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <UserPickModal
        open={pickOpen}
        onClose={() => {
          setPickOpen(false);
          setPickStageIdx(null);
        }}
        onPick={onPickUser}
        existingUserIds={stageIdsSetForPick}
      />
    </div>
  );
}

/** 메뉴 숨김 기준(CONTENT:READ)과 같은 권한이 있어야 URL 직접 접근도 열린다. */
export default function Page() {
  return (
    <PermissionGate resource="CONTENT">
      <InboxApproversPage />
    </PermissionGate>
  );
}
