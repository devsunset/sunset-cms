'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

import {
  useAddAdminGroupMembers,
  useAdminGroupCandidates,
  useAdminGroupMembers,
  useRemoveAdminGroupMember,
  useSetAdminGroupMemberDefault,
} from '@/features/system/groups/hooks/useAdminGroups';
import type { GroupMemberResponse, GroupResponse } from '@/features/system/groups/types';
import { AdminScrollableModalCard } from '@/shared/components/AdminScrollableModalCard';
import { TextField } from '@/shared/components/FilterControls';
import { PaginationNumberBar } from '@/shared/components/ListPaging';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconPlus, IconX } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';
import { codeLabel } from '@/shared/lib/status-labels';

import { Button } from '@sunset/ui';

function errorMessage(e: unknown, fallback: string): string {
  return e instanceof Error && e.message ? e.message : fallback;
}

/**
 * 그룹 구성원 모달 — 소속 사용자 조회·제거·기본 그룹 지정과
 * 미소속 사용자 검색 후 일괄 추가를 한 화면에서 처리한다.
 */
export function GroupMembersModal({
  group,
  canReadUsers,
  canUpdate,
  canManagePrivileged,
  onClose,
}: Readonly<{
  group: GroupResponse | null;
  canReadUsers: boolean;
  /** GROUP_COMPANY UPDATE 보유 여부 */
  canUpdate: boolean;
  /** 그룹 권한이 설정된 그룹의 구성원을 바꿀 수 있는지(RBAC_ADMIN UPDATE) */
  canManagePrivileged: boolean;
  onClose: () => void;
}>) {
  const [page, setPage] = useState(0);
  const [draftSearch, setDraftSearch] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');
  const [candidateSearch, setCandidateSearch] = useState('');
  const [appliedCandidateSearch, setAppliedCandidateSearch] = useState('');
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [makeDefault, setMakeDefault] = useState(false);
  const pageSize = 10;
  const { push: toast } = useToast();

  useEffect(() => {
    setPage(0);
    setDraftSearch('');
    setAppliedSearch('');
    setCandidateSearch('');
    setAppliedCandidateSearch('');
    setSelected(new Set());
    setMakeDefault(false);
  }, [group?.id]);

  const { data, isLoading, error, refetch } = useAdminGroupMembers(
    group?.id ?? null,
    { searchText: appliedSearch, page, size: pageSize },
  );
  const total = data?.total ?? 0;
  const totalPages = Math.ceil(total / pageSize) || 1;
  const members = data?.items ?? [];

  const privileged = (group?.permissionCount ?? 0) > 0;
  const canManage = canUpdate && (!privileged || canManagePrivileged);
  const canAdd = canManage && (group?.enabled ?? false);

  const candidatesQuery = useAdminGroupCandidates(
    group?.id ?? null,
    { searchText: appliedCandidateSearch, page: 0, size: 10 },
    { enabled: canAdd },
  );
  const candidates = candidatesQuery.data?.items ?? [];
  const candidateTotal = candidatesQuery.data?.total ?? 0;

  const groupDisabled = group != null && !group.enabled;
  const showCannotManageNotice = !groupDisabled && !canManage;
  const showAddMemberForm = !groupDisabled && canManage;
  const showCandidateLoading = candidatesQuery.isLoading;
  const showCandidateError =
    !candidatesQuery.isLoading && Boolean(candidatesQuery.error);
  const showCandidateEmpty =
    !candidatesQuery.isLoading &&
    !candidatesQuery.error &&
    candidates.length === 0;
  const showCandidateTable =
    !candidatesQuery.isLoading &&
    !candidatesQuery.error &&
    candidates.length > 0;
  const candidateEmptyMessage = appliedCandidateSearch
    ? '검색 조건에 맞는 미소속 사용자가 없습니다.'
    : '추가할 수 있는 미소속 사용자가 없습니다.';

  const addMembers = useAddAdminGroupMembers();
  const removeMember = useRemoveAdminGroupMember();
  const setDefault = useSetAdminGroupMemberDefault();
  const busy =
    addMembers.isPending || removeMember.isPending || setDefault.isPending;

  const toggleSelected = (userId: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(userId);
      else next.delete(userId);
      return next;
    });
  };

  const submitAdd = async () => {
    if (group == null || selected.size === 0) return;
    try {
      const result = await addMembers.mutateAsync({
        id: group.id,
        userIds: [...selected],
        makeDefault,
      });
      toast({
        title: '구성원 추가 완료',
        description:
          `${result.addedCount}명을 추가했습니다.` +
          (result.alreadyMemberCount > 0
            ? ` 이미 소속인 ${result.alreadyMemberCount}명은 건너뛰었습니다.`
            : '') +
          ` 현재 소속 ${result.memberCount}명입니다.`,
      });
      setSelected(new Set());
      setMakeDefault(false);
    } catch (e) {
      toast({
        title: '구성원 추가 실패',
        description: errorMessage(e, '추가에 실패했습니다.'),
        variant: 'destructive',
      });
    }
  };

  const submitRemove = async (member: GroupMemberResponse) => {
    if (group == null) return;
    const ok = await confirmAction(
      `${member.username ?? member.userId}(${member.userId})님을 ${group.name} 그룹에서 제거하시겠습니까?\n` +
        (member.isDefault
          ? '기본 그룹이라 제거하면 남은 소속 중 첫 그룹이 기본 그룹으로 승격되고, 남은 소속이 없으면 기본 그룹이 비워집니다.\n'
          : '') +
        '이 그룹의 자산 접근과 그룹 권한이 즉시 해제됩니다.',
    );
    if (!ok) return;
    try {
      const result = await removeMember.mutateAsync({
        id: group.id,
        userId: member.userId,
      });
      toast({
        title: '구성원 제거 완료',
        description: `현재 소속 ${result.memberCount}명입니다.`,
      });
    } catch (e) {
      toast({
        title: '구성원 제거 실패',
        description: errorMessage(e, '제거에 실패했습니다.'),
        variant: 'destructive',
      });
    }
  };

  const submitSetDefault = async (member: GroupMemberResponse) => {
    if (group == null) return;
    try {
      await setDefault.mutateAsync({ id: group.id, userId: member.userId });
      toast({
        title: '기본 그룹 지정 완료',
        description: `${member.username ?? member.userId}님의 기본 그룹이 ${group.name}(으)로 바뀌었습니다.`,
      });
    } catch (e) {
      toast({
        title: '기본 그룹 지정 실패',
        description: errorMessage(e, '지정에 실패했습니다.'),
        variant: 'destructive',
      });
    }
  };

  let membersBody;
  if (isLoading) {
    membersBody = (
      <p className="py-8 text-center text-sm text-slate-500">
        소속 사용자를 불러오는 중입니다…
      </p>
    );
  } else if (error) {
    membersBody = (
      <div className="flex flex-col items-center gap-2 py-8">
        <p className="text-sm text-red-700">
          소속 사용자 목록을 불러오지 못했습니다.
        </p>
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
  } else if (members.length === 0) {
    membersBody = (
      <p className="py-8 text-center text-sm text-slate-500">
        {appliedSearch
          ? '검색 조건에 맞는 소속 사용자가 없습니다.'
          : '아직 소속 사용자가 없습니다. 아래에서 사용자를 검색해 추가하세요.'}
      </p>
    );
  } else {
    membersBody = (
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full min-w-[42rem] text-left text-sm">
          <thead className="bg-slate-50 text-xs text-slate-600">
            <tr>
              <th className="px-3 py-2 font-medium">사용자ID</th>
              <th className="px-3 py-2 font-medium">이름</th>
              <th className="px-3 py-2 font-medium">이메일</th>
              <th className="px-3 py-2 font-medium">역할</th>
              <th className="px-3 py-2 font-medium">계정 상태</th>
              <th className="px-3 py-2 font-medium">기본 그룹</th>
              {canManage ? (
                <th className="px-3 py-2 text-center font-medium">관리</th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {members.map((m) => (
              <tr key={m.userId} className="border-t border-slate-100">
                <td className="px-3 py-2">
                  {canReadUsers ? (
                    <Link
                      href={`/admin/system/users/${encodeURIComponent(m.userId)}`}
                      className="font-medium text-foreground underline decoration-foreground/40 underline-offset-2 hover:text-foreground"
                    >
                      {m.userId}
                    </Link>
                  ) : (
                    m.userId
                  )}
                </td>
                <td className="px-3 py-2">{m.username ?? '—'}</td>
                <td className="px-3 py-2 text-slate-600">{m.email ?? '—'}</td>
                <td className="px-3 py-2">{codeLabel(m.roleId)}</td>
                <td className="px-3 py-2">{codeLabel(m.accountStatus)}</td>
                <td className="px-3 py-2">
                  {m.isDefault ? (
                    <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-foreground ring-1 ring-amber-600/20">
                      기본
                    </span>
                  ) : (
                    '—'
                  )}
                </td>
                {canManage ? (
                  <td className="px-3 py-2">
                    <span className="flex items-center justify-center gap-1.5">
                      {m.isDefault ? null : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="rounded-lg"
                          disabled={busy || !(group?.enabled ?? false)}
                          title={
                            group?.enabled
                              ? undefined
                              : '미사용 그룹은 기본 그룹으로 지정할 수 없습니다.'
                          }
                          onClick={() => void submitSetDefault(m)}
                        >
                          기본으로 지정
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="rounded-lg text-red-700 hover:bg-muted hover:text-red-800"
                        disabled={busy}
                        onClick={() => void submitRemove(m)}
                      >
                        제거
                      </Button>
                    </span>
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <ModalShell
      open={group != null}
      onClose={onClose}
      innerClassName="w-full max-w-[min(94vw,54rem)]"
    >
      <AdminScrollableModalCard
        title={
          group == null
            ? '소속 사용자'
            : `소속 사용자 — ${group.name}(${group.code})`
        }
        onClose={onClose}
        footer={
          <Button
            type="button"
            variant="outline"
            className="rounded-lg"
            onClick={onClose}
          >
            <IconX className="mr-1 h-4 w-4" />
            닫기
          </Button>
        }
      >
        <div className="flex flex-col gap-4">
          {privileged && canUpdate && !canManagePrivileged ? (
            <p
              role="note"
              className="rounded-lg bg-muted px-3 py-2 text-sm text-foreground ring-1 ring-amber-600/20"
            >
              그룹 권한이 {group?.permissionCount}건 설정된 그룹이라 구성원
              변경은 권한 관리자(RBAC_ADMIN 수정 권한 보유자)만 할 수 있습니다.
            </p>
          ) : null}

          <section className="flex flex-col gap-3">
            <div
              className="flex items-end gap-2"
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  setPage(0);
                  setAppliedSearch(draftSearch);
                }
              }}
            >
              <div className="min-w-0 flex-1">
                <TextField
                  label="소속 사용자 검색(ID·이름·이메일)"
                  value={draftSearch}
                  onChange={setDraftSearch}
                  placeholder="검색어를 입력하세요"
                />
              </div>
              <Button
                type="button"
                size="sm"
                className="h-9 shrink-0 rounded-lg"
                onClick={() => {
                  setPage(0);
                  setAppliedSearch(draftSearch);
                }}
              >
                검색
              </Button>
            </div>

            {membersBody}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-slate-600" aria-live="polite">
                총 <span className="font-semibold text-slate-800">{total}</span>
                명
              </p>
              <PaginationNumberBar
                page={page}
                totalPages={totalPages}
                total={total}
                onPageChange={setPage}
                variant="toolbar"
              />
            </div>
          </section>

          {canUpdate ? (
            <section className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3">
              <h4 className="text-sm font-bold text-slate-800">
                구성원 추가
              </h4>
              {groupDisabled ? (
                <p className="text-sm text-slate-600">
                  미사용 그룹에는 구성원을 추가할 수 없습니다. 그룹을 사용으로
                  바꾼 뒤 추가하세요. 기존 구성원 제거는 지금도 가능합니다.
                </p>
              ) : null}
              {showCannotManageNotice ? (
                <p className="text-sm text-slate-600">
                  위 안내대로 권한 관리자만 구성원을 추가할 수 있습니다.
                </p>
              ) : null}
              {showAddMemberForm ? (
                <>
                  <div
                    className="flex items-end gap-2"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        setAppliedCandidateSearch(candidateSearch);
                      }
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <TextField
                        label="추가할 사용자 검색(ID·이름·이메일)"
                        value={candidateSearch}
                        onChange={setCandidateSearch}
                        placeholder="검색어를 입력하세요"
                      />
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      className="h-9 shrink-0 rounded-lg"
                      onClick={() =>
                        setAppliedCandidateSearch(candidateSearch)
                      }
                    >
                      검색
                    </Button>
                  </div>

                  {showCandidateLoading ? (
                    <p className="py-4 text-center text-sm text-slate-500">
                      후보를 불러오는 중입니다…
                    </p>
                  ) : null}
                  {showCandidateError ? (
                    <div className="flex flex-col items-center gap-2 py-4">
                      <p className="text-sm text-red-700">
                        추가 후보를 불러오지 못했습니다.
                      </p>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => void candidatesQuery.refetch()}
                      >
                        다시 시도
                      </Button>
                    </div>
                  ) : null}
                  {showCandidateEmpty ? (
                    <p className="py-4 text-center text-sm text-slate-500">
                      {candidateEmptyMessage}
                    </p>
                  ) : null}
                  {showCandidateTable ? (
                    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                      <table className="w-full min-w-[42rem] text-left text-sm">
                        <thead className="bg-slate-50 text-xs text-slate-600">
                          <tr>
                            <th className="w-10 px-3 py-2 font-medium">
                              <span className="sr-only">선택</span>
                            </th>
                            <th className="px-3 py-2 font-medium">사용자ID</th>
                            <th className="px-3 py-2 font-medium">이름</th>
                            <th className="px-3 py-2 font-medium">이메일</th>
                            <th className="px-3 py-2 font-medium">역할</th>
                            <th className="px-3 py-2 font-medium">계정 상태</th>
                            <th className="px-3 py-2 font-medium">현재 소속</th>
                          </tr>
                        </thead>
                        <tbody>
                          {candidates.map((c) => (
                            <tr
                              key={c.userId}
                              className="border-t border-slate-100"
                            >
                              <td className="px-3 py-2">
                                <input
                                  type="checkbox"
                                  className="h-4 w-4 accent-amber-600"
                                  checked={selected.has(c.userId)}
                                  aria-label={`${c.username ?? c.userId} 선택`}
                                  onChange={(e) =>
                                    toggleSelected(c.userId, e.target.checked)
                                  }
                                />
                              </td>
                              <td className="px-3 py-2 font-medium">
                                {c.userId}
                              </td>
                              <td className="px-3 py-2">
                                {c.username ?? '—'}
                              </td>
                              <td className="px-3 py-2 text-slate-600">
                                {c.email ?? '—'}
                              </td>
                              <td className="px-3 py-2">
                                {codeLabel(c.roleId)}
                              </td>
                              <td className="px-3 py-2">
                                {codeLabel(c.accountStatus)}
                              </td>
                              <td className="px-3 py-2 text-slate-600">
                                {c.groupCount}개 그룹
                                {c.defaultGroupName
                                  ? ` · 기본 ${c.defaultGroupName}`
                                  : ' · 기본 없음'}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                      <input
                        type="checkbox"
                        className="h-4 w-4 accent-amber-600"
                        checked={makeDefault}
                        onChange={(e) => setMakeDefault(e.target.checked)}
                      />
                      추가하는 사용자의 기본 그룹을 이 그룹으로 변경
                    </label>
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-slate-500" aria-live="polite">
                        후보 {candidateTotal}명 중 {selected.size}명 선택
                        {candidateTotal > candidates.length
                          ? ' (검색으로 좁혀 선택하세요)'
                          : ''}
                      </span>
                      <Button
                        type="button"
                        size="sm"
                        className="rounded-lg"
                        disabled={busy || selected.size === 0}
                        onClick={() => void submitAdd()}
                      >
                        <IconPlus className="mr-1 h-4 w-4" />
                        {addMembers.isPending
                          ? '추가 중…'
                          : `선택한 ${selected.size}명 추가`}
                      </Button>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    기본 그룹이 없는 사용자는 이 그룹이 자동으로 기본 그룹이
                    됩니다.
                  </p>
                </>
              ) : null}
            </section>
          ) : null}
        </div>
      </AdminScrollableModalCard>
    </ModalShell>
  );
}
