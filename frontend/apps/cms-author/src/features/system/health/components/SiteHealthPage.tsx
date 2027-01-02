'use client';

import { useCallback, useEffect, useState } from 'react';

import { healthStatusClass, healthStatusLabel } from '@/features/system/health/lib/health-status';
import {
  fetchHealthHistory,
  fetchLatestHealth,
  runHealthCheck,
} from '@/features/system/health/services/health';
import type { SiteHealthRun } from '@/features/system/health/types';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconCheck, IconRotateCcw } from '@/shared/components/UiIcons';

import { Button, EmptyState, ErrorState, formatDateTimeDisplay, LoadingState } from '@sunset/ui';

function StatusBadge({ status }: Readonly<{ status: SiteHealthRun['overallStatus'] | 'DISABLED' }>) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${healthStatusClass(status)}`}>
      {healthStatusLabel(status)}
    </span>
  );
}

export function SiteHealthPage() {
  const { session } = useRbacSession();
  const canRun = canPermission(session, 'SYSTEM_HEALTH', 'UPDATE');
  const { push: toast } = useToast();
  const [latest, setLatest] = useState<SiteHealthRun | null>(null);
  const [history, setHistory] = useState<SiteHealthRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [loadedLatest, loadedHistory] = await Promise.all([
        fetchLatestHealth(),
        fetchHealthHistory(20),
      ]);
      setLatest(loadedLatest);
      setHistory(loadedHistory);
    } catch (e) {
      setError(e instanceof Error ? e.message : '상태 점검 결과를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async () => {
    setRunning(true);
    try {
      const result = await runHealthCheck();
      setLatest(result);
      toast({
        title:
          result.overallStatus === 'UP'
            ? '모든 항목이 정상입니다.'
            : `점검 완료: 전체 상태 ${healthStatusLabel(result.overallStatus)}. 이상 항목의 조치 안내를 확인하세요.`,
        variant: result.overallStatus === 'UP' ? 'success' : 'warning',
      });
      setHistory(await fetchHealthHistory(20));
    } catch (e) {
      toast({
        title: e instanceof Error ? e.message : '상태 점검 실행에 실패했습니다.',
        variant: 'destructive',
      });
    } finally {
      setRunning(false);
    }
  };

  if (loading) return <LoadingState title="상태 점검 결과를 불러오는 중입니다." />;
  if (error != null) {
    return <ErrorState description={error} onRetry={() => void load()} />;
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-foreground">최근 점검 결과</h2>
            {latest == null ? null : <StatusBadge status={latest.overallStatus} />}
            {latest?.checkedAt ? (
              <span className="text-xs text-muted-foreground">
                {formatDateTimeDisplay(latest.checkedAt)}
                {latest.checkedBy ? ` · ${latest.checkedBy}` : ''}
              </span>
            ) : null}
          </div>
          {canRun ? (
            <Button type="button" onClick={() => void run()} disabled={running}>
              <IconRotateCcw className="mr-1.5 h-4 w-4" aria-hidden />
              {running ? '점검 중…' : '지금 점검 실행'}
            </Button>
          ) : (
            <span className="text-xs text-muted-foreground">
              점검 실행은 최고 관리자만 할 수 있습니다.
            </span>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          DB·Redis·검색·스토리지·worker 후처리 큐·공개/관리자 응답·라이선스·메일 발송 설정을 확인합니다.
          이상 항목은 원인과 조치 안내를 함께 보여줍니다.
        </p>
        {latest == null ? (
          <EmptyState
            title="아직 점검 이력이 없습니다."
            description={
              canRun
                ? '지금 점검 실행을 눌러 첫 점검을 수행하세요.'
                : '최고 관리자가 점검을 실행하면 결과가 여기에 표시됩니다.'
            }
            compact
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {latest.items.map((item) => (
              <article
                key={item.key}
                className="flex flex-col gap-2 rounded-lg border border-border bg-background p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">{item.label}</h3>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-muted-foreground">{item.latencyMs}ms</span>
                    <StatusBadge status={item.status} />
                  </div>
                </div>
                <p className="text-sm text-muted-foreground">{item.detail}</p>
                {item.cause ? (
                  <p className="text-sm text-foreground">
                    <span className="font-medium">원인: </span>
                    {item.cause}
                  </p>
                ) : null}
                {item.action ? (
                  <p className="text-sm text-foreground">
                    <span className="font-medium">조치: </span>
                    {item.action}
                  </p>
                ) : null}
                {item.status === 'UP' ? (
                  <p className="flex items-center gap-1 text-xs text-emerald-700">
                    <IconCheck className="h-3.5 w-3.5" aria-hidden />
                    정상 응답을 확인했습니다.
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-base font-semibold text-foreground">점검 이력</h2>
        {history.length === 0 ? (
          <EmptyState title="점검 이력이 없습니다." compact />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">점검 시각</th>
                  <th className="px-4 py-2.5 font-medium">전체 상태</th>
                  <th className="px-4 py-2.5 font-medium">이상 항목</th>
                  <th className="px-4 py-2.5 font-medium">점검자</th>
                </tr>
              </thead>
              <tbody>
                {history.map((run) => {
                  const abnormal = run.items.filter(
                    (item) => item.status === 'DOWN' || item.status === 'DEGRADED',
                  );
                  return (
                    <tr key={run.id ?? run.checkedAt} className="border-b border-border last:border-0">
                      <td className="px-4 py-3 text-muted-foreground">
                        {run.checkedAt ? formatDateTimeDisplay(run.checkedAt) : '-'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={run.overallStatus} />
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">
                        {abnormal.length === 0
                          ? '없음'
                          : abnormal.map((item) => item.label).join(', ')}
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{run.checkedBy ?? '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
