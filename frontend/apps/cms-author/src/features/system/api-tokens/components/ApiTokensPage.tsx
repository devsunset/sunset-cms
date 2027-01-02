'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  API_TOKEN_SCOPE_OPTIONS,
  apiTokenRequestStatusLabel,
  apiTokenScopeLabel,
  apiTokenStatusClass,
  apiTokenStatusLabel,
} from '@/features/system/api-tokens/lib/api-token-labels';
import {
  approveApiTokenRequest,
  fetchApiTokenRequests,
  fetchApiTokens,
  fetchApiTokenUsage,
  issueApiToken,
  rejectApiTokenRequest,
  revokeApiToken,
} from '@/features/system/api-tokens/services/api-tokens';
import type {
  ApiToken,
  ApiTokenIssued,
  ApiTokenRequest,
  ApiTokenRequestStatus,
  ApiTokenScope,
  ApiTokenStatus,
  ApiTokenUsage,
} from '@/features/system/api-tokens/types';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconCheck, IconCopy, IconPlus, IconTrash, IconX } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, EmptyState, ErrorState, formatDateTimeDisplay, Input, LoadingState } from '@sunset/ui';

type IssueForm = {
  name: string;
  organization: string;
  email: string;
  purpose: string;
  scopes: ApiTokenScope[];
  expiryDays: number;
};

const EMPTY_FORM: IssueForm = {
  name: '',
  organization: '',
  email: '',
  purpose: '',
  scopes: ['CONTENTS_READ'],
  expiryDays: 90,
};

function Field({
  label,
  hint,
  children,
}: Readonly<{ label: string; hint?: string; children: React.ReactNode }>) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-foreground">{label}</span>
      {children}
      {hint ? <span className="text-xs text-muted-foreground">{hint}</span> : null}
    </label>
  );
}

function ScopePicker({
  value,
  onChange,
}: Readonly<{ value: readonly ApiTokenScope[]; onChange: (next: ApiTokenScope[]) => void }>) {
  return (
    <div className="flex flex-col gap-2">
      {API_TOKEN_SCOPE_OPTIONS.map((scope) => (
        <label key={scope} className="flex items-center gap-2 text-sm text-foreground">
          <input
            type="checkbox"
            className="h-4 w-4 accent-current"
            checked={value.includes(scope)}
            onChange={(event) =>
              onChange(
                event.target.checked
                  ? [...value, scope]
                  : value.filter((item) => item !== scope),
              )
            }
          />
          {apiTokenScopeLabel(scope)} ({scope})
        </label>
      ))}
    </div>
  );
}

export function ApiTokensPage() {
  const { session } = useRbacSession();
  const canCreate = canPermission(session, 'SYSTEM_API_TOKEN', 'CREATE');
  const canUpdate = canPermission(session, 'SYSTEM_API_TOKEN', 'UPDATE');
  const canDelete = canPermission(session, 'SYSTEM_API_TOKEN', 'DELETE');
  const { push: toast } = useToast();
  const [requests, setRequests] = useState<ApiTokenRequest[]>([]);
  const [tokens, setTokens] = useState<ApiToken[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<IssueForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [issued, setIssued] = useState<ApiTokenIssued | null>(null);
  const [rejectReasons, setRejectReasons] = useState<Record<number, string>>({});
  const [usage, setUsage] = useState<ApiTokenUsage | null>(null);
  const [requestFilter, setRequestFilter] = useState('ALL');
  const [tokenFilter, setTokenFilter] = useState('ALL');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [loadedRequests, loadedTokens] = await Promise.all([
        fetchApiTokenRequests(requestFilter),
        fetchApiTokens(tokenFilter),
      ]);
      setRequests(loadedRequests);
      setTokens(loadedTokens);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'API 신청·토큰을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [requestFilter, tokenFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const showIssued = async (result: ApiTokenIssued) => {
    setIssued(result);
    toast({
      title: '토큰이 발급됐습니다. 평문은 지금 한 번만 표시됩니다.',
      variant: 'success',
    });
    await load();
  };

  const approve = async (request: ApiTokenRequest) => {
    const ok = await confirmAction(
      `"${request.organization}" 신청을 승인하고 토큰을 발급하시겠습니까? 신청한 권한 범위와 기간(${request.requestedExpiryDays}일) 그대로 발급됩니다.`,
    );
    if (!ok) return;
    try {
      await showIssued(await approveApiTokenRequest(request.id));
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : '승인에 실패했습니다.', variant: 'destructive' });
    }
  };

  const reject = async (request: ApiTokenRequest) => {
    const reason = (rejectReasons[request.id] ?? '').trim();
    if (reason.length === 0) {
      toast({ title: '반려 사유를 입력하세요.', variant: 'warning' });
      return;
    }
    try {
      await rejectApiTokenRequest(request.id, reason);
      toast({ title: '신청이 반려됐습니다.', variant: 'success' });
      await load();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : '반려에 실패했습니다.', variant: 'destructive' });
    }
  };

  const issue = async () => {
    if (form.scopes.length === 0) {
      toast({ title: '권한 범위를 1개 이상 선택하세요.', variant: 'warning' });
      return;
    }
    setSaving(true);
    try {
      await showIssued(await issueApiToken(form));
      setForm(EMPTY_FORM);
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : '발급에 실패했습니다.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const revoke = async (token: ApiToken) => {
    const ok = await confirmAction(
      `토큰 "${token.name}"(${token.tokenPrefix}…)을 회수하시겠습니까? 회수 즉시 외부 연동 호출이 거부됩니다.`,
    );
    if (!ok) return;
    try {
      await revokeApiToken(token.id, '관리자 회수');
      toast({ title: '토큰이 회수됐습니다.', variant: 'success' });
      await load();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : '회수에 실패했습니다.', variant: 'destructive' });
    }
  };

  const showUsage = async (token: ApiToken) => {
    try {
      setUsage(await fetchApiTokenUsage(token.id));
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : '사용량 조회에 실패했습니다.', variant: 'destructive' });
    }
  };

  const copyToken = async () => {
    if (issued == null) return;
    try {
      await navigator.clipboard.writeText(issued.plainToken);
      toast({ title: '토큰이 복사됐습니다. 신청자에게 안전한 경로로 전달하세요.', variant: 'success' });
    } catch {
      toast({ title: '복사에 실패했습니다. 토큰을 직접 선택해 복사하세요.', variant: 'warning' });
    }
  };

  if (loading) return <LoadingState title="API 신청·토큰을 불러오는 중입니다." />;
  if (error != null) {
    return <ErrorState description={error} onRetry={() => void load()} />;
  }

  const pendingCount = requests.filter((request) => request.status === 'PENDING').length;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      {issued == null ? null : (
        <section className="flex flex-col gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-semibold text-emerald-900">
              발급된 토큰 (지금 한 번만 표시됩니다)
            </h2>
            <Button type="button" variant="outline" size="sm" onClick={() => setIssued(null)}>
              <IconX className="mr-1 h-4 w-4" aria-hidden />
              닫기
            </Button>
          </div>
          <p className="text-sm text-emerald-900">
            {issued.token.organization} · 만료{' '}
            {issued.token.expiresAt ? formatDateTimeDisplay(issued.token.expiresAt) : '-'}.
            서버에는 해시만 저장되어 다시 조회할 수 없습니다.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="min-w-0 flex-1 break-all rounded bg-white px-3 py-2 text-sm text-foreground">
              {issued.plainToken}
            </code>
            <Button type="button" onClick={() => void copyToken()}>
              <IconCopy className="mr-1.5 h-4 w-4" aria-hidden />
              복사
            </Button>
          </div>
        </section>
      )}

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">
            API 사용 신청{pendingCount > 0 ? ` (심사 중 ${pendingCount}건)` : ''}
          </h2>
          <div className="flex gap-1.5">
            {['ALL', 'PENDING', 'APPROVED', 'REJECTED'].map((status) => (
              <Button
                key={status}
                type="button"
                size="sm"
                variant={requestFilter === status ? 'default' : 'outline'}
                onClick={() => setRequestFilter(status)}
              >
                {status === 'ALL'
                  ? '전체'
                  : apiTokenRequestStatusLabel(status as ApiTokenRequestStatus)}
              </Button>
            ))}
          </div>
        </div>
        {requests.length === 0 ? (
          <EmptyState
            title="접수된 API 사용 신청이 없습니다."
            description="외부 사용자가 API 신청 페이지(/api-access)에서 신청하면 여기에 표시됩니다."
            compact
          />
        ) : (
          <div className="flex flex-col gap-3">
            {requests.map((request) => (
              <article key={request.id} className="rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {request.organization} · {request.applicantName} ({request.email})
                  </h3>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-foreground">
                    {apiTokenRequestStatusLabel(request.status)}
                  </span>
                </div>
                <p className="mt-2 text-sm text-muted-foreground">{request.purpose}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  권한 범위: {request.requestedScopes.map((scope) => apiTokenScopeLabel(scope)).join(', ')}
                  {' · '}희망 기간 {request.requestedExpiryDays}일
                  {request.createdAt ? ` · 신청 ${formatDateTimeDisplay(request.createdAt)}` : ''}
                  {request.reviewNote ? ` · 메모: ${request.reviewNote}` : ''}
                </p>
                {request.status === 'PENDING' && (canCreate || canUpdate) ? (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {canCreate ? (
                      <Button type="button" size="sm" onClick={() => void approve(request)}>
                        <IconCheck className="mr-1 h-4 w-4" aria-hidden />
                        승인·토큰 발급
                      </Button>
                    ) : null}
                    {canUpdate ? (
                      <>
                        <Input
                          className="min-w-48 flex-1"
                          placeholder="반려 사유"
                          value={rejectReasons[request.id] ?? ''}
                          onChange={(event) =>
                            setRejectReasons({ ...rejectReasons, [request.id]: event.target.value })
                          }
                        />
                        <Button type="button" size="sm" variant="outline" onClick={() => void reject(request)}>
                          <IconX className="mr-1 h-4 w-4" aria-hidden />
                          반려
                        </Button>
                      </>
                    ) : null}
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">발급 토큰</h2>
          <div className="flex gap-1.5">
            {['ALL', 'ACTIVE', 'EXPIRED', 'REVOKED'].map((status) => (
              <Button
                key={status}
                type="button"
                size="sm"
                variant={tokenFilter === status ? 'default' : 'outline'}
                onClick={() => setTokenFilter(status)}
              >
                {status === 'ALL'
                  ? '전체'
                  : apiTokenStatusLabel(status as ApiTokenStatus)}
              </Button>
            ))}
          </div>
        </div>
        {tokens.length === 0 ? (
          <EmptyState
            title="발급된 토큰이 없습니다."
            description="신청을 승인하거나 아래에서 직접 발급하면 토큰이 여기에 표시됩니다."
            compact
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[52rem] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">이름 / 소속</th>
                  <th className="px-4 py-2.5 font-medium">토큰</th>
                  <th className="px-4 py-2.5 font-medium">상태</th>
                  <th className="px-4 py-2.5 font-medium">만료</th>
                  <th className="px-4 py-2.5 font-medium">사용량</th>
                  <th className="px-4 py-2.5 text-right font-medium">작업</th>
                </tr>
              </thead>
              <tbody>
                {tokens.map((token) => (
                  <tr key={token.id} className="border-b border-border last:border-0">
                    <td className="px-4 py-3">
                      <div className="font-medium text-foreground">{token.name}</div>
                      <div className="text-xs text-muted-foreground">
                        {token.organization} · {token.email}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {token.scopes.map((scope) => apiTokenScopeLabel(scope)).join(', ')}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{token.tokenPrefix}…</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${apiTokenStatusClass(token.status)}`}>
                        {apiTokenStatusLabel(token.status)}
                      </span>
                      {token.revokeReason ? (
                        <div className="mt-1 text-xs text-muted-foreground">{token.revokeReason}</div>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {token.expiresAt ? formatDateTimeDisplay(token.expiresAt) : '-'}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      누적 {token.usageCount.toLocaleString()}회
                      {token.lastUsedAt ? (
                        <div className="text-xs">최근 {formatDateTimeDisplay(token.lastUsedAt)}</div>
                      ) : (
                        <div className="text-xs">사용 이력 없음</div>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        <Button type="button" variant="outline" size="sm" onClick={() => void showUsage(token)}>
                          사용량
                        </Button>
                        {canDelete && token.status === 'ACTIVE' ? (
                          <Button type="button" variant="outline" size="sm" onClick={() => void revoke(token)}>
                            <IconTrash className="mr-1 h-4 w-4" aria-hidden />
                            회수
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {usage == null ? null : (
          <div className="rounded-lg border border-border p-4">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-foreground">
                토큰 #{usage.tokenId} 일자별 사용량 (누적 {usage.totalUsageCount.toLocaleString()}회)
              </h3>
              <Button type="button" variant="outline" size="sm" onClick={() => setUsage(null)}>
                <IconX className="mr-1 h-4 w-4" aria-hidden />
                닫기
              </Button>
            </div>
            {usage.days.length === 0 ? (
              <p className="mt-2 text-sm text-muted-foreground">아직 사용 이력이 없습니다.</p>
            ) : (
              <ul className="mt-3 grid gap-1.5 text-sm sm:grid-cols-2">
                {usage.days.map((day) => (
                  <li key={day.usageDate} className="flex justify-between gap-3 text-muted-foreground">
                    <span>{day.usageDate}</span>
                    <span className="font-medium text-foreground">
                      {day.requestCount.toLocaleString()}회
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </section>

      {canCreate ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold text-foreground">토큰 직접 발급</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="토큰 이름">
              <Input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="예: 파트너 앱 연동"
              />
            </Field>
            <Field label="소속 기관/회사">
              <Input
                value={form.organization}
                onChange={(event) => setForm({ ...form, organization: event.target.value })}
              />
            </Field>
            <Field label="연락 이메일">
              <Input
                type="email"
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
              />
            </Field>
            <Field label="만료 기간(일)" hint="1일에서 730일 사이. 무기한 토큰은 발급하지 않습니다.">
              <Input
                type="number"
                min={1}
                max={730}
                value={form.expiryDays}
                onChange={(event) =>
                  setForm({ ...form, expiryDays: Number(event.target.value) || 90 })
                }
              />
            </Field>
            <Field label="사용 목적">
              <Input
                value={form.purpose}
                onChange={(event) => setForm({ ...form, purpose: event.target.value })}
              />
            </Field>
            <Field label="권한 범위">
              <ScopePicker
                value={form.scopes}
                onChange={(scopes) => setForm({ ...form, scopes })}
              />
            </Field>
          </div>
          <div>
            <Button type="button" onClick={() => void issue()} disabled={saving}>
              <IconPlus className="mr-1.5 h-4 w-4" aria-hidden />
              {saving ? '발급 중…' : '토큰 발급'}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            외부 연동 호출 시 X-API-Key 헤더에 토큰을 넣습니다. 토큰별 분당 120회까지 허용됩니다.
          </p>
        </section>
      ) : null}
    </div>
  );
}
