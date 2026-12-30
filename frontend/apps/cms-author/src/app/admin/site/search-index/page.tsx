'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { IconCheck, IconRotateCcw } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { EmptyState, ErrorState, formatDateTimeDisplay, LoadingState } from '@sunset/ui';

type ReindexResponse = Readonly<{
  totalPublished: number;
  indexedCount: number;
  failedCount: number;
  batchSize: number;
  recreatedIndex: boolean;
  elapsedMs: number;
}>;

type ApiResponse<T> = Readonly<{
  success: boolean;
  message?: string;
  data: T;
}>;

type ReindexHistoryResponse = Readonly<{
  id: number;
  recreateIndex: boolean;
  success: boolean;
  totalPublished: number;
  indexedCount: number;
  failedCount: number;
  elapsedMs: number;
  requestedBy?: string | null;
  errorMessage?: string | null;
  createdAt: string;
}>;

const HISTORY_LIMIT = 50;

export default function SearchIndexPage() {
  const { session, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(session, 'SEARCH_INDEX', 'READ');
  const canUpdate = canPermission(session, 'SEARCH_INDEX', 'UPDATE');
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageIsError, setMessageIsError] = useState(false);
  const [result, setResult] = useState<ReindexResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyRows, setHistoryRows] = useState<readonly ReindexHistoryResponse[]>([]);
  const [historyError, setHistoryError] = useState<string | null>(null);

  const showMessage = useCallback((text: string | null, isError = false) => {
    setMessage(text);
    setMessageIsError(isError);
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/admin/site/search/reindex-history?limit=${HISTORY_LIMIT}`, { cache: 'no-store' });
      const body = (await res.json().catch(() => null)) as ApiResponse<ReindexHistoryResponse[]> | null;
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

  const runReindex = async (recreateIndex: boolean) => {
    if (!canUpdate) {
      showMessage('실행 권한이 없습니다.', true);
      return;
    }
    const ok = await confirmAction(
      recreateIndex
        ? '검색 인덱스를 재생성 후 전체 재색인을 실행하시겠습니까?'
        : '기존 인덱스를 유지한 채 전체 재색인을 실행하시겠습니까?',
    );
    if (!ok) return;

    setRunning(true);
    showMessage(null);
    setResult(null);
    try {
      const res = await fetch('/api/admin/site/search/reindex-all', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recreateIndex }),
      });
      const body = (await res.json().catch(() => null)) as ApiResponse<ReindexResponse> | null;
      if (!res.ok || body == null || !body.success) {
        showMessage(body?.message ?? '전체 재색인 실행에 실패했습니다.', true);
        return;
      }
      setResult(body.data);
      showMessage('전체 재색인을 완료했습니다.');
      // 이력 갱신 실패는 loadHistory가 오류 상태로 표시한다(성공 메시지와 별개).
      await loadHistory();
    } catch {
      showMessage('전체 재색인 요청에 실패했습니다. 네트워크 연결을 확인한 뒤 다시 시도해 주세요.', true);
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    // 권한 확인 전/권한 없음 상태에서는 이력을 조회하지 않는다.
    if (sessionLoading || !canRead) return;
    void loadHistory();
  }, [loadHistory, sessionLoading, canRead]);

  if (sessionLoading) {
    return <PermissionSessionLoading />;
  }
  if (!canRead) {
    return <PermissionDenied resource="SEARCH_INDEX" message="조회 권한이 없습니다." />;
  }

  return (
    <div className="space-y-4 rounded-xl border bg-white p-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">검색 인덱스 운영</h2>
        <p className="text-xs text-slate-500">
          Publish 검색 인덱스를 전체 재색인합니다. 대량 데이터 환경에서는 작업 시간이 길어질 수 있습니다. 실행 유형을 선택하세요.
        </p>
      </div>

      <div className="flex justify-end">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="inline-flex h-10 min-w-[180px] items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-700 disabled:opacity-60"
            disabled={running || !canUpdate}
            onClick={() => void runReindex(false)}
          >
            {running ? <IconRotateCcw className="mr-1 h-4 w-4 animate-spin" /> : <IconCheck className="mr-1 h-4 w-4" />}
            {running ? '실행 중...' : '빠른 재색인'}
          </button>
          <button
            type="button"
            className="inline-flex h-10 min-w-[200px] items-center justify-center whitespace-nowrap rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60"
            disabled={running || !canUpdate}
            onClick={() => void runReindex(true)}
          >
            {running ? <IconRotateCcw className="mr-1 h-4 w-4 animate-spin" /> : <IconCheck className="mr-1 h-4 w-4" />}
            {running ? '실행 중...' : '초기화 후 재색인'}
          </button>
        </div>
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
          <p>totalPublished: {result.totalPublished}</p>
          <p>indexedCount: {result.indexedCount}</p>
          <p>failedCount: {result.failedCount}</p>
          <p>batchSize: {result.batchSize}</p>
          <p>recreatedIndex: {String(result.recreatedIndex)}</p>
          <p>elapsedMs: {result.elapsedMs}</p>
        </div>
      )}

      <div className="space-y-2">
        <h3 className="text-sm font-semibold text-slate-900">재색인 실행 이력 (최근 {HISTORY_LIMIT}건)</h3>
        {historyLoading ? <LoadingState compact title="이력을 불러오는 중…" /> : null}
        {historyLoading || historyError == null ? null : (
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
        )}
        {!historyLoading && historyError == null && historyRows.length === 0 ? (
          <EmptyState
            compact
            title="실행 이력이 없습니다."
            description="재색인을 실행하면 여기에 기록됩니다."
          />
        ) : null}
        {!historyLoading && historyRows.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border border-slate-200">
            <table className="min-w-full text-xs">
              <thead className="bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 text-left">일시</th>
                  <th className="px-3 py-2 text-left">옵션</th>
                  <th className="px-3 py-2 text-left">결과</th>
                  <th className="px-3 py-2 text-right">대상 수</th>
                  <th className="px-3 py-2 text-right">성공 수</th>
                  <th className="px-3 py-2 text-right">실패 수</th>
                  <th className="px-3 py-2 text-right">소요(ms)</th>
                  <th className="px-3 py-2 text-left">실행자</th>
                </tr>
              </thead>
              <tbody>
                {historyRows.map((row) => (
                  <tr key={row.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 whitespace-nowrap">{formatDateTimeDisplay(row.createdAt)}</td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {row.recreateIndex ? '재생성 후 실행' : '기존 인덱스 유지'}
                    </td>
                    <td className="px-3 py-2 whitespace-nowrap">
                      {buildResultLabel(row)}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{row.totalPublished}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{row.indexedCount}</td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">{row.failedCount}</td>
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

function buildResultLabel(row: ReindexHistoryResponse): string {
  if (row.success) {
    return '성공';
  }
  if (row.errorMessage == null || row.errorMessage.trim().length === 0) {
    return '실패';
  }
  return `실패: ${row.errorMessage}`;
}

