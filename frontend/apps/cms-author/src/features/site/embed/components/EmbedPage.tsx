'use client';

import { useCallback, useEffect, useState } from 'react';

import {
  EMBED_THEME_OPTIONS,
  embedThemeLabel,
  parseDomainInput,
} from '@/features/site/embed/lib/embed-labels';
import {
  createEmbed,
  deleteEmbed,
  fetchEmbeds,
  updateEmbed,
} from '@/features/site/embed/services/embed';
import type { ContentEmbed, EmbedTheme } from '@/features/site/embed/types';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconCopy, IconPencil, IconPlus, IconTrash } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, EmptyState, ErrorState, formatDateTimeDisplay, Input, LoadingState } from '@sunset/ui';

type EmbedForm = {
  name: string;
  contentSlug: string;
  allowedDomains: string;
  theme: EmbedTheme;
  maxWidthPx: number;
  showTitle: boolean;
  enabled: boolean;
};

const EMPTY_FORM: EmbedForm = {
  name: '',
  contentSlug: '',
  allowedDomains: '',
  theme: 'AUTO',
  maxWidthPx: 720,
  showTitle: true,
  enabled: true,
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

export function EmbedPage() {
  const { session } = useRbacSession();
  const canCreate = canPermission(session, 'SITE_EMBED', 'CREATE');
  const canUpdate = canPermission(session, 'SITE_EMBED', 'UPDATE');
  const canDelete = canPermission(session, 'SITE_EMBED', 'DELETE');
  const { push: toast } = useToast();
  const [embeds, setEmbeds] = useState<ContentEmbed[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<EmbedForm>(EMPTY_FORM);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setEmbeds(await fetchEmbeds());
    } catch (e) {
      setError(e instanceof Error ? e.message : '임베드 목록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const startEdit = (embed: ContentEmbed) => {
    setEditingId(embed.id);
    setForm({
      name: embed.name,
      contentSlug: embed.contentSlug,
      allowedDomains: embed.allowedDomains.join('\n'),
      theme: embed.theme,
      maxWidthPx: embed.maxWidthPx,
      showTitle: embed.showTitle,
      enabled: embed.enabled,
    });
  };

  const save = async () => {
    const allowedDomains = parseDomainInput(form.allowedDomains);
    if (allowedDomains.length === 0) {
      toast({ title: '허용 도메인을 1개 이상 입력하세요.', variant: 'warning' });
      return;
    }
    setSaving(true);
    try {
      const body = { ...form, allowedDomains };
      if (editingId == null) {
        await createEmbed(body);
        toast({ title: '임베드가 등록됐습니다. 코드 조각을 복사해 외부 사이트에 붙여넣으세요.', variant: 'success' });
      } else {
        await updateEmbed(editingId, body);
        toast({ title: '임베드가 수정됐습니다.', variant: 'success' });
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

  const remove = async (embed: ContentEmbed) => {
    const ok = await confirmAction(
      `임베드 "${embed.name}"을(를) 삭제하시겠습니까? 외부 사이트의 코드 조각이 즉시 동작을 멈춥니다.`,
    );
    if (!ok) return;
    try {
      await deleteEmbed(embed.id);
      toast({ title: '임베드가 삭제됐습니다.', variant: 'success' });
      await load();
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : '삭제에 실패했습니다.', variant: 'destructive' });
    }
  };

  const copy = async (text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast({ title: `${label}이(가) 복사됐습니다.`, variant: 'success' });
    } catch {
      toast({ title: '복사에 실패했습니다. 직접 선택해 복사하세요.', variant: 'warning' });
    }
  };

  if (loading) return <LoadingState title="임베드 목록을 불러오는 중입니다." />;
  if (error != null) {
    return <ErrorState description={error} onRetry={() => void load()} />;
  }

  const canEditForm = editingId == null ? canCreate : canUpdate;
  let saveLabel = editingId == null ? '임베드 등록' : '수정 저장';
  if (saving) saveLabel = '저장 중…';

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-8">
      <section className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-foreground">외부 임베드</h2>
          <span className="text-xs text-muted-foreground">
            발행 콘텐츠를 허용 도메인의 외부 사이트에만 코드 조각과 헤드리스 JSON으로 제공합니다.
          </span>
        </div>
        {embeds.length === 0 ? (
          <EmptyState
            title="등록된 임베드가 없습니다."
            description="발행 콘텐츠 슬러그와 허용 도메인을 등록하면 붙여넣을 코드 조각이 만들어집니다."
            compact
          />
        ) : (
          <div className="flex flex-col gap-3">
            {embeds.map((embed) => (
              <article key={embed.id} className="rounded-lg border border-border p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {embed.name}
                    <span className="ml-2 font-normal text-muted-foreground">
                      {embed.contentTitle ?? embed.contentSlug} ({embed.contentSlug})
                    </span>
                  </h3>
                  <div className="flex items-center gap-2">
                    {embed.contentPublished ? null : (
                      <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                        콘텐츠 미발행 상태
                      </span>
                    )}
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        embed.enabled
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-muted text-muted-foreground'
                      }`}
                    >
                      {embed.enabled ? '활성' : '비활성'}
                    </span>
                  </div>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  허용 도메인: {embed.allowedDomains.join(', ')} · 테마 {embedThemeLabel(embed.theme)}
                  {' · '}최대 너비 {embed.maxWidthPx}px · 조회 {embed.viewCount.toLocaleString()}회
                  {embed.lastViewedAt
                    ? ` · 최근 조회 ${formatDateTimeDisplay(embed.lastViewedAt)}`
                    : ' · 조회 이력 없음'}
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  <div className="flex flex-wrap items-start gap-2">
                    <code className="min-w-0 flex-1 whitespace-pre-wrap break-all rounded bg-muted/60 px-3 py-2 text-xs text-foreground">
                      {embed.snippet}
                    </code>
                    <Button type="button" variant="outline" size="sm" onClick={() => void copy(embed.snippet, '코드 조각')}>
                      <IconCopy className="mr-1 h-4 w-4" aria-hidden />
                      코드 복사
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                    <span className="break-all">헤드리스 JSON: {embed.jsonUrl}</span>
                    <Button type="button" variant="outline" size="sm" onClick={() => void copy(embed.jsonUrl, 'JSON 주소')}>
                      <IconCopy className="mr-1 h-4 w-4" aria-hidden />
                      주소 복사
                    </Button>
                  </div>
                </div>
                <div className="mt-3 flex justify-end gap-1.5">
                  {canUpdate ? (
                    <Button type="button" variant="outline" size="sm" onClick={() => startEdit(embed)}>
                      <IconPencil className="mr-1 h-4 w-4" aria-hidden />
                      수정
                    </Button>
                  ) : null}
                  {canDelete ? (
                    <Button type="button" variant="outline" size="sm" onClick={() => void remove(embed)}>
                      <IconTrash className="mr-1 h-4 w-4" aria-hidden />
                      삭제
                    </Button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      {canCreate || editingId != null ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-base font-semibold text-foreground">
            {editingId == null ? '임베드 등록' : '임베드 수정'}
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="임베드 이름">
              <Input
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                placeholder="예: 파트너 메인 배너 기사"
              />
            </Field>
            <Field label="발행 콘텐츠 슬러그" hint="발행 상태인 콘텐츠만 연결할 수 있습니다.">
              <Input
                value={form.contentSlug}
                onChange={(event) => setForm({ ...form, contentSlug: event.target.value })}
                placeholder="예: hello-world"
              />
            </Field>
            <Field
              label="허용 도메인"
              hint="한 줄에 하나씩 입력하세요. 예: www.partner.co.kr, *.partner.co.kr. 모든 사이트 허용은 * 입니다."
            >
              <textarea
                className="min-h-24 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground"
                value={form.allowedDomains}
                onChange={(event) => setForm({ ...form, allowedDomains: event.target.value })}
                placeholder={'www.partner.co.kr\n*.partner.co.kr'}
              />
            </Field>
            <div className="flex flex-col gap-4">
              <Field label="테마">
                <div className="flex flex-wrap gap-1.5">
                  {EMBED_THEME_OPTIONS.map((theme) => (
                    <Button
                      key={theme}
                      type="button"
                      size="sm"
                      variant={form.theme === theme ? 'default' : 'outline'}
                      onClick={() => setForm({ ...form, theme })}
                    >
                      {embedThemeLabel(theme)}
                    </Button>
                  ))}
                </div>
              </Field>
              <Field label="최대 너비(px)" hint="320px에서 1200px 사이입니다.">
                <Input
                  type="number"
                  min={320}
                  max={1200}
                  value={form.maxWidthPx}
                  onChange={(event) =>
                    setForm({ ...form, maxWidthPx: Number(event.target.value) || 720 })
                  }
                />
              </Field>
              <div className="flex flex-wrap gap-4">
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-current"
                    checked={form.showTitle}
                    onChange={(event) => setForm({ ...form, showTitle: event.target.checked })}
                  />
                  제목 표시
                </label>
                <label className="flex items-center gap-2 text-sm text-foreground">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-current"
                    checked={form.enabled}
                    onChange={(event) => setForm({ ...form, enabled: event.target.checked })}
                  />
                  활성화
                </label>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button type="button" onClick={() => void save()} disabled={saving || !canEditForm}>
              <IconPlus className="mr-1.5 h-4 w-4" aria-hidden />
              {saveLabel}
            </Button>
            {editingId == null ? null : (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                }}
              >
                취소
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            코드 조각의 스크립트 주소는 CMS_EMBED_PUBLIC_BASE_URL(외부에서 접근 가능한 publish API
            주소) 기준으로 만들어집니다. 운영 환경에서는 공개 도메인으로 설정하세요.
          </p>
        </section>
      ) : null}
    </div>
  );
}
