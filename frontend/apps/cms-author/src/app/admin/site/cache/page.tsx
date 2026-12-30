'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { IconTrash } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { EmptyState, ErrorState, formatDateTimeDisplay, LoadingState } from '@sunset/ui';

type FlushScope = 'ALL' | 'CONTENT_ONLY' | 'MODULES_ONLY';

type FlushResponse = Readonly<{
  scope: string;
  reason: string;
  redisEnabled: boolean;
  deletedKeys: number;
  elapsedMs: number;
}>;

type ApiResponse<T> = Readonly<{
  success: boolean;
  message?: string;
  data: T;
}>;

type CacheStatusResponse = Readonly<{
  redisEnabled: boolean;
}>;

type FlushHistoryResponse = Readonly<{
  id: number;
  scope: string;
  reason: string;
  success: boolean;
  deletedKeys: number;
  elapsedMs: number;
  redisEnabled: boolean;
  requestedBy?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}>;

const SCOPE_OPTIONS: ReadonlyArray<Readonly<{ value: FlushScope; label: string; hint: string }>> = [
  { value: 'ALL', label: '전체', hint: '공개 콘텐츠 캐시 전체를 무효화합니다.' },
  { value: 'CONTENT_ONLY', label: '콘텐츠', hint: '상세/경로/목록 캐시만 무효화합니다.' },
  { value: 'MODULES_ONLY', label: '모듈', hint: '모듈/메뉴 캐시만 무효화합니다.' },
];
const HISTORY_LIMIT = 50;

export default function PublishCachePage() {
  const { session, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(session, 'SITE_CACHE', 'READ');
  const canUpdate = canPermission(session, 'SITE_CACHE', 'UPDATE');
  const [scope, setScope] = useState<FlushScope>('ALL');
  const [reason, setReason] = useState('');
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageIsError, setMessageIsError] = useState(false);
  const [result, setResult] = useState<FlushResponse | null>(null);
  const [redisEnabled, setRedisEnabled] = useState(true);
  const [statusLoading, setStatusLoading] = useState(true);
  /** 상태 조회 자체가 실패한 경우. Redis 비활성(정상 응답)과 구분한다. */
  const [statusError, setStatusError] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyRows, setHistoryRows] = useState<readonly FlushHistoryResponse[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const showMessage = useCallback((text: string | null, isError = false) => {
    setMessage(text);
    setMessageIsError(isError);
  }, []);

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    try {
      const res = await fetch('/api/admin/site/cache/publish/flush', { cache: 'no-store' });
      const body = (await res.json().catch(() => null)) as ApiResponse<CacheStatusResponse> | null;
      if (!res.ok || body == null || !body.success) {
        // 조회 실패를 Redis 비활성으로 단정하지 않는다. 상태를 모르는 동안 실행을 막는다.
        setStatusError(body?.message ?? '캐시 상태를 확인하지 못했습니다.');
        return;
      }
      setStatusError(null);
      setRedisEnabled(body.data.redisEnabled === true);
    } catch {
      setStatusError('캐시 상태를 확인하지 못했습니다. 네트워크 연결을 확인해 주세요.');
    } finally {
      setStatusLoading(false);
    }
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/admin/site/cache/publish/history?limit=${HISTORY_LIMIT}`, { cache: 'no-store' });
      const body = (await res.json().catch(() => null)) as ApiResponse<FlushHistoryResponse[]> | null;
      if (!res.ok || body == null || !body.success) {
        // 실패를 빈 이력으로 위장하지 않는다. 기존 행이 있으면 그대로 두고 오류만 알린다.
        setHistoryError(body?.message ?? '실행 이력을 불러오지 못했습니다.');
        return;
      }
      setHistoryError(null);
      setHistoryRows(Array.isArray(body.data) ? body.data : []);
    } catch {
      setHistoryError('실행 이력을 불러오지 못했습니다. 네트워크 연결을 확인해 주세요.');
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    // 권한 확인 전/권한 없음 상태에서는 상태·이력을 조회하지 않는다.
    if (sessionLoading || !canRead) return;
    void loadStatus();
  }, [loadStatus, sessionLoading, canRead]);

  useEffect(() => {
    if (sessionLoading || !canRead) return;
    void loadHistory();
  }, [loadHistory, sessionLoading, canRead]);

  if (sessionLoading) {
    return <PermissionSessionLoading />;
  }
  if (!canRead) {
    return <PermissionDenied resource="SITE_CACHE" message="조회 권한이 없습니다." />;
  }
  const historyResultView = historyLoading ? (
    <LoadingState compact title="이력을 불러오는 중…" />
  ) : null;
  const historyErrorView =
    historyLoading || historyError == null ? null : (
      <ErrorState
        compact
        title={historyError}
        description={
          historyRows.length > 0
            ? '아래 이력은 마지막으로 불러온 내용입니다. 다시 시도해 최신 이력을 확인해 주세요.'
            : undefined
        }
        onRetry={() => void loadHistory()}
      />
    );
  const emptyHistoryView =
    !historyLoading && historyError == null && historyRows.length === 0 ? (
      <EmptyState
        compact
        title="실행 이력이 없습니다."
        description="캐시 무효화를 실행하면 여기에 기록됩니다."
      />
    ) : null;

  const runFlush = async () => {
    if (!canUpdate) {
      showMessage('실행 권한이 없습니다.', true);
      return;
    }
    if (statusError != null) {
      showMessage('캐시 상태를 확인하지 못해 실행할 수 없습니다. 상태를 다시 확인해 주세요.', true);
      return;
    }
    if (!redisEnabled) {
      showMessage('Redis가 비활성화되어 캐시 무효화를 실행할 수 없습니다.', true);
      return;
    }
    if (reason.trim().length === 0) {
      showMessage('실행 사유를 입력하세요.', true);
      return;
    }
    const ok = await confirmAction('Publish 캐시 무효화를 실행하시겠습니까?');
    if (!ok) return;

    setRunning(true);
    showMessage(null);
    setResult(null);
    try {
      const res = await fetch('/api/admin/site/cache/publish/flush', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, reason: reason.trim() }),
      });
      const body = (await res.json().catch(() => null)) as ApiResponse<FlushResponse> | null;
      if (!res.ok || body == null || !body.success) {
        showMessage(body?.message ?? '캐시 무효화에 실패했습니다.', true);
        return;
      }
      setResult(body.data);
      showMessage('캐시 무효화를 완료했습니다.');
      setScope('ALL');
      setReason('');
      // 이력 갱신 실패는 loadHistory가 오류 상태로 표시한다(성공 메시지와 별개).
      await loadHistory();
    } catch {
      showMessage('캐시 무효화 요청에 실패했습니다. 네트워크 연결을 확인한 뒤 다시 시도해 주세요.', true);
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border bg-white p-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Publish 캐시 운영</h2>
        <p className="text-xs text-slate-500">공개 콘텐츠 캐시를 수동으로 무효화합니다. 실행 사유 입력이 필요합니다.</p>
      </div>
      {statusLoading || statusError == null ? null : (
        <ErrorState compact title={statusError} onRetry={() => void loadStatus()} />
      )}
      {!statusLoading && statusError == null && !redisEnabled ? (
        <div className="rounded-lg border border-border bg-muted px-3 py-2 text-xs text-amber-800">
          Redis 비활성 상태입니다. 캐시 무효화 기능은 사용할 수 없습니다.
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {SCOPE_OPTIONS.map((item) => (
          <label
            key={item.value}
            htmlFor={`flush-scope-${item.value}`}
            className="flex cursor-pointer items-start gap-2 rounded-lg border p-3 text-sm"
          >
            <input
              id={`flush-scope-${item.value}`}
              type="radio"
              name="scope"
              aria-label={`${item.label} 범위 무효화`}
              checked={scope === item.value}
              onChange={() => setScope(item.value)}
            />
            <span>
              <span className="block font-medium text-slate-900">{item.label}</span>
              <span className="block text-xs text-slate-500">{item.hint}</span>
            </span>
          </label>
        ))}
      </div>

      <label className="block space-y-1 text-sm">
        <span className="block text-slate-700">실행 사유</span>
        <input
          type="text"
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="예: 대량 콘텐츠 반영 직후 stale 응답 제거 (최대 500자)"
          maxLength={500}
        />
      </label>

      <div className="flex justify-end">
        <button
          type="button"
          className="inline-flex h-10 min-w-[180px] items-center justify-center whitespace-nowrap rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-60"
          disabled={running || !canUpdate || !redisEnabled || statusLoading || statusError != null}
          onClick={runFlush}
        >
          <IconTrash className="mr-1 h-4 w-4" />
          {running ? '무효화 실행 중...' : '캐시 무효화 실행'}
        </button>
      </div>

      {message == null ? null : (
        <p
          role={messageIsError ? 'alert' : undefined}
          className={messageIsError ? 'text-xs font-medium text-rose-700' : 'text-xs text-slate-700'}
        >
          {message}
        </p>
      )}
      {result == null ? null : (
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <p>scope: {result.scope}</p>
          <p>redisEnabled: {String(result.redisEnabled)}</p>
          <p>deletedKeys: {result.deletedKeys}</p>
          <p>elapsedMs: {result.elapsedMs}</p>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-900">무효화 실행 이력 (최근 {HISTORY_LIMIT}건)</h3>
        {historyResultView}
        {historyErrorView}
        {emptyHistoryView}
        {!historyLoading && historyRows.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left">일시</th>
                  <th className="px-3 py-2 text-left">범위</th>
                  <th className="px-3 py-2 text-left">사유</th>
                  <th className="px-3 py-2 text-left">결과</th>
                  <th className="px-3 py-2 text-right">삭제 키</th>
                  <th className="px-3 py-2 text-right">소요(ms)</th>
                  <th className="px-3 py-2 text-left">실행자</th>
                </tr>
              </thead>
              <tbody>
                {historyRows.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 whitespace-nowrap">{formatDateTimeDisplay(row.createdAt)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{row.scope}</td>
                    <td className="px-3 py-2">
                      <span className="block max-w-[420px] truncate" title={row.reason}>
                        {row.reason}
                      </span>
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {buildResultLabel(row)}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{row.deletedKeys}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{row.elapsedMs}</td>
                    <td className="px-3 py-2 whitespace-nowrap">{row.requestedBy ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function buildResultLabel(row: FlushHistoryResponse): string {
  if (row.success) {
    return '성공';
  }
  if (row.errorMessage == null || row.errorMessage.trim().length === 0) {
    return '실패';
  }
  return `실패: ${row.errorMessage}`;
}

