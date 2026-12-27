'use client';

import { useCallback, useEffect, useState } from 'react';

import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { IconCheck, IconRotateCcw } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { EmptyState, formatDateTimeDisplay,LoadingState } from '@sunset/ui';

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

type ReindexHistoryRow = Readonly<{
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
  const { session } = useRbacSession();
  const canRead = canPermission(session, 'RBAC_ADMIN', 'READ');
  const canUpdate = canPermission(session, 'RBAC_ADMIN', 'UPDATE');
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<ReindexResponse | null>(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyRows, setHistoryRows] = useState<readonly ReindexHistoryRow[]>([]);

  const runReindex = async (recreateIndex: boolean) => {
    if (!canUpdate) {
      setMessage('실행 권한이 없습니다.');
      return;
    }
    const ok = await confirmAction(
      recreateIndex
        ? '검색 인덱스를 재생성 후 전체 재색인을 실행하시겠습니까?'
        : '기존 인덱스를 유지한 채 전체 재색인을 실행하시겠습니까?',
    );
    if (!ok) return;

    setRunning(true);
    setMessage(null);
    setResult(null);
    const res = await fetch('/api/admin/site/search/reindex-all', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ recreateIndex }),
    });
    const body = (await res.json()) as ApiResponse<ReindexResponse>;
    setRunning(false);
    if (!res.ok || !body.success) {
      setMessage(body.message ?? '전체 재색인 실행에 실패했습니다.');
      return;
    }
    setResult(body.data);
    setMessage('전체 재색인을 완료했습니다.');
    await loadHistory();
  };

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    const res = await fetch(`/api/admin/site/search/reindex-history?limit=${HISTORY_LIMIT}`, { cache: 'no-store' });
    const body = (await res.json()) as ApiResponse<ReindexHistoryRow[]>;
    if (!res.ok || !body.success) {
      setHistoryRows([]);
      setHistoryLoading(false);
      return;
    }
    setHistoryRows(body.data ?? []);
    setHistoryLoading(false);
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  if (!canRead) {
    return <div className="rounded-xl border bg-white p-6 text-sm text-slate-600">조회 권한이 없습니다.</div>;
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
            className="inline-flex h-10 min-w-[200px] items-center justify-center whitespace-nowrap rounded-lg bg-blue-600 px-5 text-sm font-semibold text-white disabled:opacity-60"
            disabled={running || !canUpdate}
            onClick={() => void runReindex(true)}
          >
            {running ? <IconRotateCcw className="mr-1 h-4 w-4 animate-spin" /> : <IconCheck className="mr-1 h-4 w-4" />}
            {running ? '실행 중...' : '초기화 후 재색인'}
          </button>
        </div>
      </div>

      {message == null ? null : <p className="text-xs text-slate-700">{message}</p>}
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
        {!historyLoading && historyRows.length === 0 ? (
          <EmptyState compact title="실행 이력이 없습니다." description="재색인을 실행하면 여기에 기록됩니다." />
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

function buildResultLabel(row: ReindexHistoryRow): string {
  if (row.success) {
    return '성공';
  }
  if (row.errorMessage == null || row.errorMessage.trim().length === 0) {
    return '실패';
  }
  return `실패: ${row.errorMessage}`;
}

