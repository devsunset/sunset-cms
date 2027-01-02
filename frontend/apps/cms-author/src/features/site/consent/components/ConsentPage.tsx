'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  CONSENT_ACTION_OPTIONS,
  type ConsentAction,
  consentActionLabel,
  formatConsentRate,
  validatePrivacyPolicyForm,
} from '@/features/site/consent/lib/consent-format';
import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { IconCheck, IconSave } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import {
  Button,
  EmptyState,
  ErrorState,
  formatDateTimeDisplay,
  LoadingState,
} from '@sunset/ui';

type ApiResponse<T> = Readonly<{
  success: boolean;
  message?: string;
  data: T | null;
}>;

type PrivacyPolicy = Readonly<{
  version: number;
  title: string;
  body: string;
  bannerMessage: string;
  effectiveAt: string | null;
  published: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}>;

type ConsentStats = Readonly<{
  grantCount: number;
  denyCount: number;
  withdrawCount: number;
  totalCount: number;
  consentRate: number | null;
}>;

type ConsentRecord = Readonly<{
  id: number;
  visitorKeyHashPrefix: string;
  action: string;
  policyVersion: number;
  ipHashPrefix: string | null;
  userAgent: string | null;
  createdAt: string;
}>;

type ConsentRecordPage = Readonly<{
  items: readonly ConsentRecord[];
  total: number;
  page: number;
  size: number;
}>;

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...init });
  const body = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok || body == null || !body.success || body.data == null) {
    throw new Error(body?.message ?? `요청에 실패했습니다. (${res.status})`);
  }
  return body.data;
}

const INPUT_CLASS =
  'h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50 disabled:text-slate-400';
const PAGE_SIZE = 20;

/**
 * 동의·개인정보 화면: 처리방침(저장 시 버전 상승 → 동의 배너 재표시)과
 * 동의·거부·철회 기록·집계를 관리한다.
 */
export function ConsentPage() {
  const { session, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(session, 'SITE_CONSENT', 'READ');
  const canUpdate = canPermission(session, 'SITE_CONSENT', 'UPDATE');

  const [policy, setPolicy] = useState<PrivacyPolicy | null>(null);
  const [policyError, setPolicyError] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [bannerMessage, setBannerMessage] = useState('');
  const [effectiveAt, setEffectiveAt] = useState('');
  const [published, setPublished] = useState(true);
  const [saving, setSaving] = useState(false);

  const [stats, setStats] = useState<ConsentStats | null>(null);
  const [records, setRecords] = useState<ConsentRecordPage | null>(null);
  const [recordsError, setRecordsError] = useState<string | null>(null);
  const [recordsLoading, setRecordsLoading] = useState(true);
  const [actionFilter, setActionFilter] = useState<'' | ConsentAction>('');
  const [page, setPage] = useState(0);

  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const applyPolicy = useCallback((next: PrivacyPolicy) => {
    setPolicy(next);
    setTitle(next.title);
    setBody(next.body);
    setBannerMessage(next.bannerMessage);
    setEffectiveAt(next.effectiveAt ?? '');
    setPublished(next.published);
  }, []);

  const loadPolicy = useCallback(async () => {
    setPolicyError(null);
    try {
      applyPolicy(await fetchJson<PrivacyPolicy>('/api/admin/site/consent/policy'));
    } catch (e) {
      setPolicyError(e instanceof Error ? e.message : '처리방침을 불러오지 못했습니다.');
    }
  }, [applyPolicy]);

  const loadRecords = useCallback(async () => {
    setRecordsLoading(true);
    setRecordsError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        size: String(PAGE_SIZE),
      });
      if (actionFilter !== '') params.set('action', actionFilter);
      const [nextRecords, nextStats] = await Promise.all([
        fetchJson<ConsentRecordPage>(`/api/admin/site/consent/records?${params.toString()}`),
        fetchJson<ConsentStats>('/api/admin/site/consent/stats'),
      ]);
      setRecords(nextRecords);
      setStats(nextStats);
    } catch (e) {
      setRecordsError(e instanceof Error ? e.message : '동의 기록을 불러오지 못했습니다.');
    } finally {
      setRecordsLoading(false);
    }
  }, [actionFilter, page]);

  useEffect(() => {
    if (sessionLoading || !canRead) return;
    void loadPolicy();
  }, [canRead, loadPolicy, sessionLoading]);

  useEffect(() => {
    if (sessionLoading || !canRead) return;
    void loadRecords();
  }, [canRead, loadRecords, sessionLoading]);

  if (sessionLoading) {
    return <PermissionSessionLoading />;
  }
  if (!canRead) {
    return (
      <PermissionDenied
        resource="SITE_CONSENT"
        message="동의·개인정보 화면을 보려면 SITE_CONSENT 조회 권한이 필요합니다. 권한 부여 메뉴에서 위임받을 수 있습니다."
      />
    );
  }

  const savePolicy = async () => {
    const problem = validatePrivacyPolicyForm({
      title,
      body,
      bannerMessage,
      effectiveAt,
      published,
    });
    if (problem != null) {
      setMessage(problem);
      setIsError(true);
      return;
    }
    const ok = await confirmAction(
      '처리방침을 저장하면 버전이 올라가 모든 방문자에게 동의 배너가 다시 표시됩니다. 저장하시겠습니까?',
    );
    if (!ok) return;
    setSaving(true);
    setMessage(null);
    try {
      const next = await fetchJson<PrivacyPolicy>('/api/admin/site/consent/policy', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          body: body.trim(),
          bannerMessage: bannerMessage.trim(),
          effectiveAt: effectiveAt === '' ? null : effectiveAt,
          published,
        }),
      });
      applyPolicy(next);
      setIsError(false);
      setMessage(
        `처리방침 버전 ${next.version}을 저장했습니다. 공개 처리방침 페이지와 동의 배너에 반영됩니다(최대 5초).`,
      );
    } catch (e) {
      setIsError(true);
      setMessage(e instanceof Error ? e.message : '저장에 실패했습니다.');
    } finally {
      setSaving(false);
    }
  };

  const totalPages = records == null ? 1 : Math.max(1, Math.ceil(records.total / PAGE_SIZE));

  return (
    <div className="space-y-4">
      <section aria-label="개인정보 처리방침" className="rounded-xl border bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">동의·개인정보</h2>
        <p className="mt-1 text-xs text-slate-500">
          개인정보 처리방침과 동의 배너 문구를 관리합니다. 저장하면 버전이 올라가 방문자에게
          동의 배너가 다시 표시되고, 공개 처리방침 페이지(/privacy)에 반영됩니다.
        </p>
        {policyError != null && (
          <div className="mt-3">
            <ErrorState compact title={policyError} onRetry={() => void loadPolicy()} />
          </div>
        )}
        {policyError == null && policy == null ? (
          <div className="mt-3">
            <LoadingState compact title="처리방침을 불러오는 중…" />
          </div>
        ) : null}
        {policy != null && (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                현재 버전 {policy.version}
              </span>
              <span
                className={`rounded-full px-2 py-0.5 font-medium ${
                  policy.published
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'bg-slate-100 text-slate-500'
                }`}
              >
                {policy.published ? '공개 중' : '비공개'}
              </span>
              {policy.updatedAt && (
                <span>
                  마지막 변경 {formatDateTimeDisplay(policy.updatedAt)}
                  {policy.updatedBy ? ` · ${policy.updatedBy}` : ''}
                </span>
              )}
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label htmlFor="consent-title" className="text-sm font-medium text-slate-700">
                  제목
                </label>
                <input
                  id="consent-title"
                  className={`${INPUT_CLASS} mt-1`}
                  value={title}
                  maxLength={200}
                  disabled={!canUpdate || saving}
                  onChange={(e) => setTitle(e.target.value)}
                />
              </div>
              <div>
                <label htmlFor="consent-effective" className="text-sm font-medium text-slate-700">
                  시행일
                </label>
                <input
                  id="consent-effective"
                  type="date"
                  className={`${INPUT_CLASS} mt-1`}
                  value={effectiveAt}
                  disabled={!canUpdate || saving}
                  onChange={(e) => setEffectiveAt(e.target.value)}
                />
              </div>
            </div>
            <div>
              <label htmlFor="consent-banner" className="text-sm font-medium text-slate-700">
                동의 배너 안내 문구
              </label>
              <textarea
                id="consent-banner"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
                rows={2}
                maxLength={500}
                value={bannerMessage}
                disabled={!canUpdate || saving}
                onChange={(e) => setBannerMessage(e.target.value)}
              />
              <p className="mt-1 text-right text-[11px] text-slate-400">
                {bannerMessage.length}/500자
              </p>
            </div>
            <div>
              <label htmlFor="consent-body" className="text-sm font-medium text-slate-700">
                처리방침 본문
              </label>
              <textarea
                id="consent-body"
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed text-slate-900 outline-none focus:border-slate-500 focus:ring-2 focus:ring-slate-200 disabled:bg-slate-50 disabled:text-slate-400"
                rows={14}
                value={body}
                disabled={!canUpdate || saving}
                onChange={(e) => setBody(e.target.value)}
              />
              <p className="mt-1 text-xs text-slate-500">
                일반 텍스트로 입력하면 줄바꿈이 그대로 공개 페이지에 표시됩니다.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={published}
                  disabled={!canUpdate || saving}
                  onChange={(e) => setPublished(e.target.checked)}
                />
                공개하기 (끄면 처리방침 페이지와 동의 배너가 숨겨집니다)
              </label>
              <Button type="button" disabled={!canUpdate || saving} onClick={() => void savePolicy()}>
                <IconSave className="mr-1" />
                {saving ? '저장 중…' : '처리방침 저장'}
              </Button>
            </div>
            {canUpdate ? null : (
              <p className="text-xs text-amber-800">
                수정 권한(SITE_CONSENT 수정)이 없어 조회만 할 수 있습니다.
              </p>
            )}
          </div>
        )}
        {message == null ? null : (
          <p
            role={isError ? 'alert' : undefined}
            className={`mt-3 flex items-start gap-1 text-xs font-medium ${
              isError ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {isError ? null : <IconCheck className="mt-px shrink-0" />}
            {message}
          </p>
        )}
      </section>

      <section aria-label="동의 기록" className="rounded-xl border bg-white p-4">
        <h3 className="text-sm font-semibold text-slate-900">동의 기록</h3>
        <p className="mt-1 text-xs text-slate-500">
          방문자의 동의·거부·철회 기록입니다. 방문자 키와 IP는 해시 앞부분만 표시합니다.
        </p>
        {stats != null && (
          <dl className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-5">
            <StatItem label="동의" value={`${stats.grantCount.toLocaleString()}건`} />
            <StatItem label="거부" value={`${stats.denyCount.toLocaleString()}건`} />
            <StatItem label="철회" value={`${stats.withdrawCount.toLocaleString()}건`} />
            <StatItem label="전체" value={`${stats.totalCount.toLocaleString()}건`} />
            <StatItem label="동의율" value={formatConsentRate(stats.consentRate)} />
          </dl>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {CONSENT_ACTION_OPTIONS.map((option) => (
            <button
              key={option.value || 'ALL'}
              type="button"
              aria-pressed={actionFilter === option.value}
              onClick={() => {
                setActionFilter(option.value);
                setPage(0);
              }}
              className={`h-8 rounded-full px-3 text-xs font-medium transition-colors ${
                actionFilter === option.value
                  ? 'bg-slate-900 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {option.label}
            </button>
          ))}
          <span className="ml-auto text-xs text-slate-500">
            {records == null ? '' : `총 ${records.total.toLocaleString()}건`}
          </span>
        </div>
        {recordsError != null && (
          <div className="mt-3">
            <ErrorState compact title={recordsError} onRetry={() => void loadRecords()} />
          </div>
        )}
        {recordsError == null && recordsLoading && records == null ? (
          <div className="mt-3">
            <LoadingState compact title="동의 기록을 불러오는 중…" />
          </div>
        ) : null}
        {records != null && records.items.length === 0 && !recordsLoading ? (
          <div className="mt-3">
            <EmptyState
              compact
              title="아직 동의 기록이 없습니다."
              description="방문자가 동의 배너에서 선택하면 여기에 기록됩니다."
            />
          </div>
        ) : null}
        {records != null && records.items.length > 0 && (
          <>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-3 font-medium">구분</th>
                    <th className="py-2 pr-3 font-medium">처리방침 버전</th>
                    <th className="py-2 pr-3 font-medium">방문자</th>
                    <th className="py-2 pr-3 font-medium">IP 해시</th>
                    <th className="py-2 pr-3 font-medium">브라우저</th>
                    <th className="py-2 font-medium">기록 시각</th>
                  </tr>
                </thead>
                <tbody>
                  {records.items.map((record) => (
                    <tr key={record.id} className="border-b border-slate-100 text-slate-700">
                      <td className="py-2 pr-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${actionBadgeClass(record.action)}`}
                        >
                          {consentActionLabel(record.action)}
                        </span>
                      </td>
                      <td className="py-2 pr-3">v{record.policyVersion}</td>
                      <td className="py-2 pr-3 font-mono text-xs">{record.visitorKeyHashPrefix}…</td>
                      <td className="py-2 pr-3 font-mono text-xs">
                        {record.ipHashPrefix ? `${record.ipHashPrefix}…` : '-'}
                      </td>
                      <td className="max-w-[240px] truncate py-2 pr-3 text-xs text-slate-500">
                        {record.userAgent ?? '-'}
                      </td>
                      <td className="whitespace-nowrap py-2 text-xs">
                        {formatDateTimeDisplay(record.createdAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-3 flex items-center justify-end gap-2 text-xs text-slate-600">
              <Button
                type="button"
                variant="outline"
                disabled={page <= 0 || recordsLoading}
                onClick={() => setPage((prev) => Math.max(0, prev - 1))}
              >
                이전
              </Button>
              <span>
                {page + 1} / {totalPages} 페이지
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={page + 1 >= totalPages || recordsLoading}
                onClick={() => setPage((prev) => prev + 1)}
              >
                다음
              </Button>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function StatItem({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <div className="rounded-lg bg-slate-50 px-3 py-2">
      <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold text-slate-900">{value}</dd>
    </div>
  );
}

function actionBadgeClass(action: string): string {
  if (action === 'GRANT') return 'bg-emerald-50 text-emerald-700';
  if (action === 'DENY') return 'bg-rose-50 text-rose-700';
  return 'bg-amber-50 text-amber-800';
}
