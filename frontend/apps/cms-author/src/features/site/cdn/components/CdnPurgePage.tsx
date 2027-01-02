'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  CDN_PROVIDER_GUIDES,
  cdnEventLabel,
  guideForProvider,
} from '@/features/site/cdn/lib/cdn-examples';
import {
  createCdnTarget,
  deleteCdnTarget,
  fetchCdnLogs,
  fetchCdnTargets,
  purgeCdnManually,
  resendCdnLog,
  sendCdnTest,
  updateCdnTarget,
} from '@/features/site/cdn/services/cdn';
import type { CdnProvider, CdnPurgeLog, CdnTarget } from '@/features/site/cdn/types';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconCheck, IconPencil, IconPlus, IconRotateCcw, IconTrash } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, EmptyState, ErrorState, formatDateTimeDisplay, Input, LoadingState } from '@sunset/ui';

type TargetForm = {
  name: string;
  provider: CdnProvider;
  webhookUrl: string;
  publicBaseUrl: string;
  signingSecret: string;
  enabled: boolean;
  timeoutSeconds: number;
  maxAttempts: number;
};

const EMPTY_FORM: TargetForm = {
  name: '',
  provider: 'GENERIC',
  webhookUrl: '',
  publicBaseUrl: '',
  signingSecret: '',
  enabled: true,
  timeoutSeconds: 10,
  maxAttempts: 3,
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

export function CdnPurgePage() {
  const { session } = useRbacSession();
  const canCreate = canPermission(session, 'SITE_CDN', 'CREATE');
  const canUpdate = canPermission(session, 'SITE_CDN', 'UPDATE');
  const canDelete = canPermission(session, 'SITE_CDN', 'DELETE');
  const { push: toast } = useToast();
  const [targets, setTargets] = useState<CdnTarget[]>([]);
  const [logs, setLogs] = useState<CdnPurgeLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<TargetForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [manualPaths, setManualPaths] = useState('/');
  const [guideProvider, setGuideProvider] = useState<CdnProvider>('GENERIC');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [loadedTargets, loadedLogs] = await Promise.all([fetchCdnTargets(), fetchCdnLogs(50)]);
      setTargets(loadedTargets);
      setLogs(loadedLogs);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'CDN 설정을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingState title="CDN 설정을 불러오는 중입니다." />;
  if (error != null) {
    return <ErrorState description={error} onRetry={() => void load()} />;
  }

  const patch = (partial: Partial<TargetForm>) => setForm({ ...form, ...partial });

  const startEdit = (target: CdnTarget) => {
    setEditingId(target.id);
    setForm({
      name: target.name,
      provider: target.provider,
      webhookUrl: target.webhookUrl,
      publicBaseUrl: target.publicBaseUrl ?? '',
      signingSecret: '',
      enabled: target.enabled,
      timeoutSeconds: target.timeoutSeconds,
      maxAttempts: target.maxAttempts,
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      const body = { ...form, clearSigningSecret: false };
      if (editingId == null) {
        await createCdnTarget(body);
        toast({ title: 'CDN 대상이 등록됐습니다.', variant: 'success' });
      } else {
        await updateCdnTarget(editingId, body);
        toast({ title: 'CDN 대상이 수정됐습니다.', variant: 'success' });
      }
      setEditingId(null);
      setForm(EMPTY_FORM);
      await load();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : '저장에 실패했습니다.', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (action: () => Promise<CdnPurgeLog>, successTitle: string) => {
    try {
      const result = await action();
      toast({
        title: result.success ? successTitle : `발송 실패: ${result.errorMessage ?? '수신기 응답을 확인하세요.'}`,
        variant: result.success ? 'success' : 'destructive',
      });
      await load();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : '발송에 실패했습니다.', variant: 'destructive' });
    }
  };

  const manualPurge = async () => {
    const paths = manualPaths.split('\n').map((line) => line.trim()).filter((line) => line.length > 0);
    try {
      const results = await purgeCdnManually(paths);
      const failed = results.filter((result) => !result.success).length;
      toast({
        title: failed === 0
          ? `${results.length}개 대상에 무효화 웹훅을 보냈습니다.`
          : `${results.length}개 중 ${failed}개 발송이 실패했습니다. 이력을 확인하세요.`,
        variant: failed === 0 ? 'success' : 'warning',
      });
      await load();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : '수동 무효화에 실패했습니다.', variant: 'destructive' });
    }
  };

  const removeTarget = async (target: CdnTarget) => {
    const ok = await confirmAction(`CDN 대상 "${target.name}"을(를) 삭제하시겠습니까? 발송 이력은 남습니다.`);
    if (!ok) return;
    try {
      await deleteCdnTarget(target.id);
      toast({ title: 'CDN 대상이 삭제됐습니다.', variant: 'success' });
      await load();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : '삭제에 실패했습니다.', variant: 'destructive' });
    }
  };

  const guide = guideForProvider(guideProvider);
  const saveLabel = editingId == null ? '대상 등록' : '수정 저장';
  const canEditForm = editingId == null ? canCreate : canUpdate;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-foreground">purge 대상</h2>
          <span className="text-xs text-muted-foreground">
            콘텐츠 발행·취소·삭제 시 활성화된 대상에 서명 웹훅을 자동 발송합니다.
          </span>
        </div>
        {targets.length === 0 ? (
          <EmptyState
            title="등록된 CDN 대상이 없습니다."
            description="대상을 등록하고 활성화하면 발행 시 자동으로 캐시 무효화 웹훅이 발송됩니다."
            compact
          />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[44rem] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">이름</th>
                  <th className="px-4 py-2.5 font-medium">CDN</th>
                  <th className="px-4 py-2.5 font-medium">웹훅 URL</th>
                  <th className="px-4 py-2.5 font-medium">상태</th>
                  <th className="px-4 py-2.5 text-right font-medium">작업</th>
                </tr>
              </thead>
              <tbody>
                {targets.map((target) => (
                  <tr key={target.id} className="border-b border-border last:border-0">
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-foreground">{target.name}</td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {guideForProvider(target.provider).label}
                    </td>
                    <td className="max-w-64 truncate px-4 py-3 text-muted-foreground" title={target.webhookUrl}>
                      {target.webhookUrl}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        target.enabled ? 'bg-emerald-100 text-emerald-800' : 'bg-muted text-muted-foreground'
                      }`}>
                        {target.enabled ? '활성' : '비활성'}
                      </span>
                      {target.signingSecretConfigured ? (
                        <span className="ml-2 text-xs text-muted-foreground">서명 사용</span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-1.5">
                        {canUpdate ? (
                          <>
                            <Button type="button" variant="outline" size="sm" onClick={() => void runAction(() => sendCdnTest(target.id), '테스트 웹훅이 도착했습니다.')}>
                              <IconCheck className="mr-1 h-4 w-4" aria-hidden />
                              테스트
                            </Button>
                            <Button type="button" variant="outline" size="sm" onClick={() => startEdit(target)}>
                              <IconPencil className="mr-1 h-4 w-4" aria-hidden />
                              수정
                            </Button>
                          </>
                        ) : null}
                        {canDelete ? (
                          <Button type="button" variant="outline" size="sm" onClick={() => void removeTarget(target)}>
                            <IconTrash className="mr-1 h-4 w-4" aria-hidden />
                            삭제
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
      </section>

      {canCreate || canUpdate ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold text-foreground">
            {editingId == null ? '대상 등록' : '대상 수정'}
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="이름">
              <Input value={form.name} onChange={(e) => patch({ name: e.target.value })} placeholder="운영 CDN" />
            </Field>
            <Field label="CDN 종류" hint="설정 예제 안내용입니다. 발송은 서명 웹훅으로 통일됩니다.">
              <select
                className="h-10 rounded-md border border-input bg-background px-3 text-sm text-foreground"
                value={form.provider}
                onChange={(e) => patch({ provider: e.target.value as CdnProvider })}
              >
                {CDN_PROVIDER_GUIDES.map((item) => (
                  <option key={item.provider} value={item.provider}>{item.label}</option>
                ))}
              </select>
            </Field>
            <Field label="웹훅 URL" hint="purge 요청을 받을 수신기 주소입니다.">
              <Input value={form.webhookUrl} onChange={(e) => patch({ webhookUrl: e.target.value })} placeholder="https://hooks.your-company.kr/cdn-purge" />
            </Field>
            <Field label="공개 기준 URL" hint="purge 대상 절대 URL을 만들 때 경로 앞에 붙입니다. 비우면 경로만 보냅니다.">
              <Input value={form.publicBaseUrl} onChange={(e) => patch({ publicBaseUrl: e.target.value })} placeholder="https://www.your-company.kr" />
            </Field>
            <Field label="서명 키" hint="HMAC-SHA256 서명에 씁니다. 암호화해 저장하고 다시 표시하지 않습니다. 비우면 기존 값을 유지합니다.">
              <Input
                type="password"
                value={form.signingSecret}
                onChange={(e) => patch({ signingSecret: e.target.value })}
                placeholder={editingId == null ? '서명 키 입력' : '변경할 때만 입력'}
                autoComplete="new-password"
              />
            </Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="타임아웃(초)">
                <Input
                  type="number" min={1} max={30} value={form.timeoutSeconds}
                  onChange={(e) => patch({ timeoutSeconds: Number(e.target.value) })}
                />
              </Field>
              <Field label="최대 시도">
                <Input
                  type="number" min={1} max={5} value={form.maxAttempts}
                  onChange={(e) => patch({ maxAttempts: Number(e.target.value) })}
                />
              </Field>
              <Field label="활성">
                <button
                  type="button"
                  role="switch"
                  aria-checked={form.enabled}
                  aria-label="대상 활성"
                  onClick={() => patch({ enabled: !form.enabled })}
                  className={`relative h-10 w-full rounded-md border text-sm font-medium ${
                    form.enabled ? 'border-foreground bg-foreground text-background' : 'border-input bg-background text-muted-foreground'
                  }`}
                >
                  {form.enabled ? '활성' : '비활성'}
                </button>
              </Field>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            {editingId == null ? null : (
              <Button type="button" variant="outline" onClick={() => { setEditingId(null); setForm(EMPTY_FORM); }}>
                취소
              </Button>
            )}
            <Button type="button" disabled={saving || !canEditForm} onClick={() => void save()}>
              <IconPlus className="mr-1 h-4 w-4" aria-hidden />
              {saving ? '저장 중…' : saveLabel}
            </Button>
          </div>
        </section>
      ) : null}

      {canUpdate ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold text-foreground">수동 무효화</h2>
          <Field label="무효화할 경로" hint="한 줄에 하나씩 입력합니다. 활성화된 모든 대상에 발송됩니다.">
            <textarea
              className="min-h-20 rounded-md border border-input bg-background px-3 py-2 font-mono text-sm text-foreground"
              value={manualPaths}
              onChange={(e) => setManualPaths(e.target.value)}
            />
          </Field>
          <div className="flex justify-end">
            <Button type="button" onClick={() => void manualPurge()}>
              <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
              지금 무효화
            </Button>
          </div>
        </section>
      ) : null}

      <section className="flex flex-col gap-4">
        <h2 className="text-base font-semibold text-foreground">CDN별 설정 예제</h2>
        <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="CDN 종류">
          {CDN_PROVIDER_GUIDES.map((item) => (
            <button
              key={item.provider}
              type="button"
              role="tab"
              aria-selected={guideProvider === item.provider}
              onClick={() => setGuideProvider(item.provider)}
              className={`rounded-md border px-3 py-1.5 text-sm ${
                guideProvider === item.provider
                  ? 'border-foreground bg-foreground text-background'
                  : 'border-input bg-background text-foreground'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="rounded-lg border border-border bg-muted/40 px-4 py-4">
          <p className="text-sm text-foreground">{guide.summary}</p>
          <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
            {guide.steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
          <pre className="mt-4 overflow-x-auto rounded-md bg-background px-3 py-3 font-mono text-xs leading-relaxed text-foreground">
            {guide.receiverExample}
          </pre>
          <p className="mt-3 text-xs text-muted-foreground">
            웹훅 본문: {'{ event, deliveryId, contentId, slug, urls, timestamp }'} · 서명 헤더:
            X-Sunset-Cdn-Signature: t=타임스탬프,v1=HMAC-SHA256(서명 키, &quot;타임스탬프.본문&quot;)
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-base font-semibold text-foreground">발송 이력</h2>
        {logs.length === 0 ? (
          <EmptyState title="발송 이력이 없습니다." description="콘텐츠를 발행하거나 테스트 발송을 실행하면 여기에 기록됩니다." compact />
        ) : (
          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[48rem] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left text-xs text-muted-foreground">
                  <th className="px-4 py-2.5 font-medium">시각</th>
                  <th className="px-4 py-2.5 font-medium">대상</th>
                  <th className="px-4 py-2.5 font-medium">이벤트</th>
                  <th className="px-4 py-2.5 font-medium">결과</th>
                  <th className="px-4 py-2.5 font-medium">URL</th>
                  <th className="px-4 py-2.5 text-right font-medium">작업</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.deliveryId} className="border-b border-border last:border-0">
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">
                      {log.createdAt ? formatDateTimeDisplay(log.createdAt) : '-'}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-foreground">{log.targetName}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-muted-foreground">{cdnEventLabel(log.eventType)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        log.success ? 'bg-emerald-100 text-emerald-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {log.success ? '성공' : '실패'}
                      </span>
                      <span className="ml-2 text-xs text-muted-foreground">
                        {log.attempts}회 시도{log.httpStatus ? ` · HTTP ${log.httpStatus}` : ''}
                      </span>
                      {!log.success && log.errorMessage ? (
                        <p className="mt-1 max-w-64 text-xs text-red-700">{log.errorMessage}</p>
                      ) : null}
                    </td>
                    <td className="max-w-64 truncate px-4 py-3 text-muted-foreground" title={log.urls.join('\n')}>
                      {log.urls.join(', ')}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canUpdate && !log.success && log.id != null ? (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => void runAction(() => resendCdnLog(log.id as number), '재발송에 성공했습니다.')}
                        >
                          <IconRotateCcw className="mr-1 h-4 w-4" aria-hidden />
                          재발송
                        </Button>
                      ) : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
