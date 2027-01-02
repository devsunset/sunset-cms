'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import {
  disableConfirmMessage,
  featureStateLabel,
  type SiteFeatureSetting,
  sortFeatureSettings,
} from '@/features/system/site-settings/lib/site-settings';
import { IconCheck } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { EmptyState, ErrorState, formatDateTimeDisplay, LoadingState } from '@sunset/ui';

type ApiResponse<T> = Readonly<{
  success: boolean;
  message?: string;
  data: T | null;
}>;

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: 'no-store', ...init });
  const body = (await res.json().catch(() => null)) as ApiResponse<T> | null;
  if (!res.ok || body == null || !body.success || body.data == null) {
    throw new Error(body?.message ?? `요청에 실패했습니다. (${res.status})`);
  }
  return body.data;
}

/**
 * 사이트 설정: 공개 기능을 켜고 끈다. 끄면 공개 화면 진입점과 API가
 * 실제로 막히며, 반영은 최대 5초 안에 이뤄진다. 기본 권한은 최고 관리자만이다.
 */
export function SiteSettingsPage() {
  const { session, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(session, 'SYSTEM_SITE_SETTING', 'READ');
  const canUpdate = canPermission(session, 'SYSTEM_SITE_SETTING', 'UPDATE');

  const [rows, setRows] = useState<SiteFeatureSetting[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyCode, setBusyCode] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await fetchJson<SiteFeatureSetting[]>('/api/admin/system/site-settings');
      setRows(sortFeatureSettings(data));
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : '사이트 설정을 불러오지 못했습니다.');
    }
  }, []);

  useEffect(() => {
    if (sessionLoading || !canRead) return;
    void load();
  }, [canRead, load, sessionLoading]);

  if (sessionLoading) {
    return <PermissionSessionLoading />;
  }
  if (!canRead) {
    return (
      <PermissionDenied
        resource="SYSTEM_SITE_SETTING"
        message="사이트 설정은 기본적으로 최고 관리자만 볼 수 있습니다. 권한 부여 메뉴에서 위임받을 수 있습니다."
      />
    );
  }

  const toggle = async (row: SiteFeatureSetting) => {
    const nextEnabled = !row.enabled;
    if (!nextEnabled) {
      const ok = await confirmAction(disableConfirmMessage(row));
      if (!ok) return;
    }
    setBusyCode(row.featureCode);
    setMessage(null);
    // 낙관적 반영 후 서버 응답으로 확정한다. 실패하면 원래 상태로 되돌린다.
    setRows((prev) =>
      prev?.map((item) =>
        item.featureCode === row.featureCode ? { ...item, enabled: nextEnabled } : item,
      ) ?? prev,
    );
    try {
      const updated = await fetchJson<SiteFeatureSetting>(
        `/api/admin/system/site-settings/${encodeURIComponent(row.featureCode)}`,
        {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: nextEnabled }),
        },
      );
      setRows((prev) =>
        prev?.map((item) => (item.featureCode === row.featureCode ? updated : item)) ?? prev,
      );
      setIsError(false);
      setMessage(
        `${row.label} 기능을 ${nextEnabled ? '켰습니다' : '껐습니다'}. 공개 화면과 API에 최대 5초 안에 반영됩니다.`,
      );
    } catch (e) {
      setRows((prev) =>
        prev?.map((item) =>
          item.featureCode === row.featureCode ? { ...item, enabled: row.enabled } : item,
        ) ?? prev,
      );
      setIsError(true);
      setMessage(
        e instanceof Error
          ? `${row.label} 기능 변경에 실패했습니다: ${e.message}`
          : `${row.label} 기능 변경에 실패했습니다.`,
      );
    } finally {
      setBusyCode(null);
    }
  };

  return (
    <div className="space-y-4">
      <section aria-label="사이트 설정" className="rounded-xl border bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">사이트 설정</h2>
        <p className="mt-1 text-xs text-slate-500">
          공개 기능을 켜고 끕니다. 끄면 공개 화면에서 진입점이 사라지고 관련 API도 실제로
          막힙니다. 변경은 최대 5초 안에 공개 사이트에 반영됩니다.
        </p>
        {canUpdate ? null : (
          <p className="mt-2 text-xs text-amber-800">
            수정 권한(SYSTEM_SITE_SETTING 수정)이 없어 조회만 할 수 있습니다.
          </p>
        )}
        {loadError != null && (
          <div className="mt-3">
            <ErrorState compact title={loadError} onRetry={() => void load()} />
          </div>
        )}
        {loadError == null && rows == null ? (
          <div className="mt-3">
            <LoadingState compact title="사이트 설정을 불러오는 중…" />
          </div>
        ) : null}
        {rows != null && rows.length === 0 ? (
          <div className="mt-3">
            <EmptyState compact title="토글할 수 있는 기능이 없습니다." />
          </div>
        ) : null}
        {rows != null && rows.length > 0 && (
          <ul className="mt-4 divide-y divide-slate-100">
            {rows.map((row) => (
              <li
                key={row.featureCode}
                className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3"
              >
                <div className="min-w-0 flex-1 basis-64">
                  <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-slate-900">
                    {row.label}
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        row.enabled
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {featureStateLabel(row.enabled)}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">{row.description}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{row.effect}</p>
                  {row.updatedAt && (
                    <p className="mt-0.5 text-[11px] text-slate-400">
                      마지막 변경 {formatDateTimeDisplay(row.updatedAt)}
                      {row.updatedBy ? ` · ${row.updatedBy}` : ''}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={row.enabled}
                  aria-label={`${row.label} 기능 ${row.enabled ? '끄기' : '켜기'}`}
                  disabled={!canUpdate || busyCode === row.featureCode}
                  onClick={() => void toggle(row)}
                  className={`relative h-7 w-12 shrink-0 rounded-full transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-500 disabled:cursor-not-allowed disabled:opacity-50 ${
                    row.enabled ? 'bg-emerald-600' : 'bg-slate-300'
                  }`}
                >
                  <span
                    aria-hidden
                    className={`absolute top-0.5 h-6 w-6 rounded-full bg-white shadow transition-all ${
                      row.enabled ? 'left-[22px]' : 'left-0.5'
                    }`}
                  />
                </button>
              </li>
            ))}
          </ul>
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
    </div>
  );
}
