'use client';

import { useEffect, useState } from 'react';

import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { IconTrash } from '@/shared/components/ui-icons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { EmptyState, formatDateTimeDisplay,LoadingState } from '@sunset/ui';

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

type FlushHistoryRow = Readonly<{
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
  const { session } = useRbacSession();
  const canRead = canPermission(session, 'RBAC_ADMIN', 'READ');
  const canUpdate = canPermission(session, 'RBAC_ADMIN', 'UPDATE');
  const [scope, setScope] = useState<FlushScope>('ALL');
  const [reason, setReason] = useState('');
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<FlushResponse | null>(null);
  const [redisEnabled, setRedisEnabled] = useState(true);
  const [statusLoading, setStatusLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyRows, setHistoryRows] = useState<readonly FlushHistoryRow[]>([]);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setStatusLoading(true);
      const res = await fetch('/api/admin/site/cache/publish/flush', { cache: 'no-store' });
      const body = (await res.json()) as ApiResponse<CacheStatusResponse>;
      if (!active) return;
      if (!res.ok || !body.success) {
        setRedisEnabled(false);
        setMessage(body.message ?? '캐시 상태를 확인하지 못했습니다. Redis 비활성으로 간주합니다.');
        setStatusLoading(false);
        return;
      }
      setRedisEnabled(body.data.redisEnabled === true);
      setStatusLoading(false);
    };
    void run();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const run = async () => {
      setHistoryLoading(true);
      const res = await fetch(`/api/admin/site/cache/publish/history?limit=${HISTORY_LIMIT}`, { cache: 'no-store' });
      const body = (await res.json()) as ApiResponse<FlushHistoryRow[]>;
      if (!active) return;
      if (!res.ok || !body.success) {
        setHistoryRows([]);
        setHistoryLoading(false);
        return;
      }
      setHistoryRows(body.data ?? []);
      setHistoryLoading(false);
    };
    void run();
    return () => {
      active = false;
    };
  }, []);

  if (!canRead) {
    return <div className="rounded-xl border bg-white p-6 text-sm text-slate-600">조회 권한이 없습니다.</div>;
  }
  const historyResultView = historyLoading ? (
    <LoadingState compact title="이력을 불러오는 중…" />
  ) : null;
  const emptyHistoryView =
    !historyLoading && historyRows.length === 0 ? (
      <EmptyState compact title="실행 이력이 없습니다." description="캐시 무효화를 실행하면 여기에 기록됩니다." />
    ) : null;

  const runFlush = async () => {
    if (!canUpdate) {
      setMessage('실행 권한이 없습니다.');
      return;
    }
    if (!redisEnabled) {
      setMessage('Redis가 비활성화되어 캐시 무효화를 실행할 수 없습니다.');
      return;
    }
    if (reason.trim().length === 0) {
      setMessage('실행 사유를 입력하세요.');
      return;
    }
    const ok = await confirmAction('Publish 캐시 무효화를 실행하시겠습니까?');
    if (!ok) return;

    setRunning(true);
    setMessage(null);
    setResult(null);
    const res = await fetch('/api/admin/site/cache/publish/flush', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scope, reason: reason.trim() }),
    });
    const body = (await res.json()) as ApiResponse<FlushResponse>;
    setRunning(false);
    if (!res.ok || !body.success) {
      setMessage(body.message ?? '캐시 무효화에 실패했습니다.');
      return;
    }
    setResult(body.data);
    setMessage('캐시 무효화를 완료했습니다.');
    setScope('ALL');
    setReason('');
    const historyRes = await fetch(`/api/admin/site/cache/publish/history?limit=${HISTORY_LIMIT}`, { cache: 'no-store' });
    const historyBody = (await historyRes.json()) as ApiResponse<FlushHistoryRow[]>;
    if (historyRes.ok && historyBody.success) {
      setHistoryRows(historyBody.data ?? []);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border bg-white p-4">
      <div>
        <h2 className="text-base font-semibold text-slate-900">Publish 캐시 운영</h2>
        <p className="text-xs text-slate-500">공개 콘텐츠 캐시를 수동으로 무효화합니다. 실행 사유 입력이 필요합니다.</p>
      </div>
      {!statusLoading && !redisEnabled ? (
        <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-800">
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

      <label className="space-y-1 text-sm">
        <span className="text-slate-700">실행 사유</span>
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
          className="inline-flex h-10 min-w-[180px] items-center justify-center whitespace-nowrap rounded-lg bg-rose-600 px-5 text-sm font-semibold text-white disabled:opacity-60"
          disabled={running || !canUpdate || !redisEnabled || statusLoading}
          onClick={runFlush}
        >
          <IconTrash className="mr-1 h-4 w-4" />
          {running ? '무효화 실행 중...' : '캐시 무효화 실행'}
        </button>
      </div>

      {message == null ? null : <p className="text-xs text-slate-700">{message}</p>}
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

function buildResultLabel(row: FlushHistoryRow): string {
  if (row.success) {
    return '성공';
  }
  if (row.errorMessage == null || row.errorMessage.trim().length === 0) {
    return '실패';
  }
  return `실패: ${row.errorMessage}`;
}

