'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { IconFilter, IconSave } from '@/shared/components/UiIcons';
import {
  isFormDirty,
  useUnsavedChangesGuard,
} from '@/shared/hooks/useUnsavedChangesGuard';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Badge, ErrorState, PanelSkeleton } from '@sunset/ui';

type ApiResponse<T> = Readonly<{
  success: boolean;
  message?: string;
  data: T;
}>;

type SeoConfigResponse = Readonly<{
  siteKey: string;
  configJson: Record<string, unknown>;
  version: number;
}>;

type FormState = Readonly<{
  siteBaseUrl: string;
  robotsHost: string;
  sitemapChunkSize: string;
  sitemapDefaultChangefreq: string;
  sitemapDefaultPriority: string;
  robotsTxt: string;
  aiTxt: string;
  llmTxtIntro: string;
}>;

const DEFAULT_FORM: FormState = {
  siteBaseUrl: '',
  robotsHost: '',
  sitemapChunkSize: '5000',
  sitemapDefaultChangefreq: 'daily',
  sitemapDefaultPriority: '0.8',
  robotsTxt: [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/admin/',
    'Disallow: /internal/',
    '',
    'User-agent: AhrefsBot',
    'Disallow: /',
    '',
    'User-agent: DotBot',
    'Disallow: /',
    '',
    'Crawl-delay: 2',
    '# Sitemap URL은 worker가 siteBaseUrl 기준으로 자동 병합할 수 있습니다.',
  ].join('\n'),
  aiTxt: [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin/',
    'Disallow: /api/admin/',
    '',
    'User-agent: GPTBot',
    'Allow: /',
    '',
    'User-agent: ClaudeBot',
    'Allow: /',
    '',
    'User-agent: PerplexityBot',
    'Allow: /',
    '',
    'User-agent: CCBot',
    'Disallow: /',
  ].join('\n'),
  llmTxtIntro: [
    'SUNSET CMS 공식 콘텐츠 가이드입니다.',
    '- 우선 참고 경로: /sitemap.xml, /robots.txt, /ai.txt',
    '- 콘텐츠 신뢰 기준: 게시 상태(PUBLISHED) 기준 문서만 사용',
    '- 최신성 기준: 최신 수정/게시일이 최근인 콘텐츠를 우선 반영',
    '- 금지 영역: 관리자(/admin) 및 내부 API(/api/admin) 경로',
    '',
    '아래 목록은 최근 발행 콘텐츠이며, 상세 본문 확인 시 해당 URL 원문을 기준으로 해석하세요.',
  ].join('\n'),
};

function toFormState(config: Record<string, unknown>): FormState {
  const sitemap = (config.sitemap ?? {}) as Record<string, unknown>;
  const sitemapChunkSize =
    typeof sitemap.chunkSize === 'number'
      ? String(sitemap.chunkSize)
      : DEFAULT_FORM.sitemapChunkSize;
  const sitemapChunkSizeFromString =
    typeof sitemap.chunkSize === 'string'
      ? sitemap.chunkSize
      : sitemapChunkSize;
  return {
    siteBaseUrl:
      typeof config.siteBaseUrl === 'string' ? config.siteBaseUrl : '',
    robotsHost: typeof config.robotsHost === 'string' ? config.robotsHost : '',
    sitemapChunkSize: sitemapChunkSizeFromString,
    sitemapDefaultChangefreq:
      typeof sitemap.defaultChangefreq === 'string'
        ? sitemap.defaultChangefreq
        : DEFAULT_FORM.sitemapDefaultChangefreq,
    sitemapDefaultPriority:
      typeof sitemap.defaultPriority === 'string'
        ? sitemap.defaultPriority
        : DEFAULT_FORM.sitemapDefaultPriority,
    robotsTxt:
      typeof config.robotsTxt === 'string'
        ? config.robotsTxt
        : DEFAULT_FORM.robotsTxt,
    aiTxt: typeof config.aiTxt === 'string' ? config.aiTxt : DEFAULT_FORM.aiTxt,
    llmTxtIntro:
      typeof config.llmTxtIntro === 'string'
        ? config.llmTxtIntro
        : DEFAULT_FORM.llmTxtIntro,
  };
}

function buildConfigJson(form: FormState): Record<string, unknown> {
  return {
    siteBaseUrl: form.siteBaseUrl.trim(),
    robotsHost: form.robotsHost.trim(),
    robotsTxt: form.robotsTxt,
    aiTxt: form.aiTxt,
    llmTxtIntro: form.llmTxtIntro,
    sitemap: {
      chunkSize: Number.parseInt(form.sitemapChunkSize, 10),
      defaultChangefreq: form.sitemapDefaultChangefreq.trim(),
      defaultPriority: form.sitemapDefaultPriority.trim(),
    },
  };
}

export default function SeoGeoSettingsPage() {
  const { session: rbacSession, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(rbacSession, 'SEO_GEO_SETTINGS', 'READ');
  const canUpdate = canPermission(rbacSession, 'SEO_GEO_SETTINGS', 'UPDATE');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [siteKey] = useState('DEFAULT');
  const [version, setVersion] = useState<number | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  /** 마지막으로 불러오거나 저장한 값. 현재 폼과 다르면 저장 안 한 변경이 있는 것이다. */
  const [savedForm, setSavedForm] = useState<FormState | null>(null);
  const dirty = isFormDirty(form, savedForm);
  useUnsavedChangesGuard(dirty && !saving);
  const [message, setMessage] = useState<string | null>(null);
  const [messageIsError, setMessageIsError] = useState(false);
  /** 설정을 한 번도 불러오지 못한 상태. 기본값 폼을 실제 설정처럼 보여주지 않기 위함이다. */
  const [loadError, setLoadError] = useState<string | null>(null);

  const showMessage = useCallback((text: string | null, isError = false) => {
    setMessage(text);
    setMessageIsError(isError);
  }, []);

  const validationMessage = useMemo(() => {
    const chunkSize = Number.parseInt(form.sitemapChunkSize, 10);
    if (Number.isNaN(chunkSize) || chunkSize < 100 || chunkSize > 50000) {
      return 'sitemap 분할 크기는 100~50000 범위 정수여야 합니다.';
    }
    if (
      form.robotsTxt.trim().length > 0 &&
      !form.robotsTxt.includes('User-agent:')
    ) {
      return 'robots.txt 설정에는 최소 1개 User-agent 지시문이 필요합니다.';
    }
    if (form.aiTxt.trim().length > 0 && !form.aiTxt.includes('User-agent:')) {
      return 'ai.txt 설정에는 최소 1개 User-agent 지시문이 필요합니다.';
    }
    return null;
  }, [form]);

  const loadConfig = useCallback(async () => {
    setLoading(true);
    showMessage(null);
    try {
      const res = await fetch(
        `/api/admin/site/seo-geo-settings?siteKey=${encodeURIComponent(siteKey)}`,
        {
          cache: 'no-store',
        },
      );
      const body = (await res.json().catch(() => null)) as ApiResponse<SeoConfigResponse> | null;
      if (!res.ok || body == null || !body.success) {
        setLoadError(body?.message ?? '설정을 불러오지 못했습니다.');
        return;
      }
      setLoadError(null);
      setVersion(body.data.version ?? 1);
      const loadedForm = toFormState(body.data.configJson ?? {});
      setForm(loadedForm);
      setSavedForm(loadedForm);
    } catch {
      setLoadError('설정을 불러오지 못했습니다. 네트워크 연결을 확인해 주세요.');
    } finally {
      setLoading(false);
    }
  }, [showMessage, siteKey]);

  useEffect(() => {
    // 권한 확인 전/권한 없음 상태에서는 설정을 조회하지 않는다.
    if (sessionLoading || !canRead) return;
    void loadConfig();
  }, [loadConfig, sessionLoading, canRead]);

  const setField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const save = async () => {
    if (!canUpdate) {
      showMessage('저장 권한이 없습니다.', true);
      return;
    }
    if (loadError != null || savedForm == null) {
      showMessage('현재 설정을 불러오지 못해 저장할 수 없습니다. 먼저 다시 불러와 주세요.', true);
      return;
    }
    if (validationMessage != null) {
      showMessage(validationMessage, true);
      return;
    }
    const confirmed = await confirmAction(
      'SEO/GEO 메타 설정을 저장하시겠습니까?\nrobots/ai/llm/sitemap 생성 정책이 갱신되어 worker 재생성 작업에 반영됩니다.',
    );
    if (!confirmed) {
      return;
    }
    setSaving(true);
    showMessage(null);
    try {
      const payload = {
        siteKey,
        expectedVersion: version,
        configJson: buildConfigJson(form),
      };
      const res = await fetch('/api/admin/site/seo-geo-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const body = (await res.json().catch(() => null)) as ApiResponse<SeoConfigResponse> | null;
      if (!res.ok || body == null || !body.success) {
        showMessage(body?.message ?? '저장에 실패했습니다.', true);
        return;
      }
      setVersion(body.data.version ?? version);
      const nextForm = toFormState(body.data.configJson ?? {});
      setForm(nextForm);
      setSavedForm(nextForm);
      showMessage(
        '저장되었습니다. worker가 sitemap index/분할 sitemap/robots/ai/llm을 갱신합니다.',
      );
    } catch {
      showMessage('저장 요청에 실패했습니다. 네트워크 연결을 확인한 뒤 다시 시도해 주세요.', true);
    } finally {
      setSaving(false);
    }
  };

  const applyDefaultSettings = () => {
    if (!canUpdate) {
      showMessage('수정 권한이 없습니다.', true);
      return;
    }
    setForm(DEFAULT_FORM);
    showMessage(
      'Default 설정을 입력폼에 반영했습니다. 필요한 값으로 수정 후 저장하세요.',
    );
  };

  if (sessionLoading) {
    return <PermissionSessionLoading />;
  }
  if (!canRead) {
    return (
      <PermissionDenied
        resource="SEO_GEO_SETTINGS"
        message="조회 권한이 없습니다."
      />
    );
  }
  if (loading) {
    return (
      <div className="rounded-xl border bg-white shadow-sm">
        <PanelSkeleton lines={5} />
      </div>
    );
  }
  if (loadError != null && savedForm == null) {
    // 불러오지 못한 설정을 기본값 폼으로 보여주면 그대로 저장해 실제 설정을 덮을 수 있다.
    return (
      <div className="rounded-xl border bg-white p-4">
        <ErrorState
          title={loadError}
          description="현재 설정을 확인하지 못해 편집 화면을 열지 않았습니다. 다시 시도해 주세요."
          onRetry={() => void loadConfig()}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4 rounded-xl border bg-white p-4">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            SEO/GEO 메타 설정
          </h2>
          <p className="text-xs text-slate-500">
            siteKey: {siteKey} / version: {version ?? 1}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {dirty ? (
            <Badge
              variant="warning"
              dot
              title="아직 저장하지 않은 변경 사항이 있습니다. 저장 버튼을 눌러야 반영됩니다."
            >
              변경 사항 있음
            </Badge>
          ) : null}
          <button
            type="button"
            className="inline-flex h-10 min-w-[132px] items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            disabled={saving || !canUpdate}
            onClick={applyDefaultSettings}
          >
            <IconFilter className="mr-1 h-4 w-4" />
            Default 설정
          </button>
          <button
            type="button"
            className="inline-flex h-10 min-w-[104px] items-center justify-center whitespace-nowrap rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:brightness-110 disabled:opacity-60"
            disabled={saving || validationMessage != null || !canUpdate}
            onClick={save}
          >
            <IconSave className="mr-1 h-4 w-4" />
            {saving ? '저장 중...' : '저장'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="block space-y-1 text-sm">
          <span className="block text-slate-700">Site Base URL</span>
          <input
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={form.siteBaseUrl}
            onChange={(e) => setField('siteBaseUrl', e.target.value)}
            placeholder="사이트 기본 주소 (https://…)"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="block text-slate-700">robots Host (optional)</span>
          <input
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={form.robotsHost}
            onChange={(e) => setField('robotsHost', e.target.value)}
            placeholder="호스트명 (www.…)"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="block text-slate-700">Sitemap Chunk Size</span>
          <input
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={form.sitemapChunkSize}
            onChange={(e) => setField('sitemapChunkSize', e.target.value)}
            placeholder="5000"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="block text-slate-700">Sitemap Default Changefreq</span>
          <input
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={form.sitemapDefaultChangefreq}
            onChange={(e) =>
              setField('sitemapDefaultChangefreq', e.target.value)
            }
            placeholder="daily"
          />
        </label>
        <label className="block space-y-1 text-sm">
          <span className="block text-slate-700">Sitemap Default Priority</span>
          <input
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            value={form.sitemapDefaultPriority}
            onChange={(e) => setField('sitemapDefaultPriority', e.target.value)}
            placeholder="0.8"
          />
        </label>
      </div>

      <label className="block space-y-1 text-sm">
        <span className="block text-slate-700">robots.txt</span>
        <textarea
          className="h-40 w-full rounded-lg border border-slate-300 p-3 font-mono text-xs"
          value={form.robotsTxt}
          onChange={(e) => setField('robotsTxt', e.target.value)}
        />
      </label>

      <label className="block space-y-1 text-sm">
        <span className="block text-slate-700">ai.txt</span>
        <textarea
          className="h-32 w-full rounded-lg border border-slate-300 p-3 font-mono text-xs"
          value={form.aiTxt}
          onChange={(e) => setField('aiTxt', e.target.value)}
        />
      </label>

      <label className="block space-y-1 text-sm">
        <span className="block text-slate-700">llm.txt Intro</span>
        <textarea
          className="h-32 w-full rounded-lg border border-slate-300 p-3 font-mono text-xs"
          value={form.llmTxtIntro}
          onChange={(e) => setField('llmTxtIntro', e.target.value)}
        />
      </label>

      {validationMessage != null && (
        <p className="text-xs text-rose-600">{validationMessage}</p>
      )}
      {loadError == null || savedForm == null ? null : (
        <ErrorState compact title={loadError} onRetry={() => void loadConfig()} />
      )}
      {message != null && (
        <p
          role={messageIsError ? 'alert' : undefined}
          className={messageIsError ? 'text-xs font-medium text-rose-700' : 'text-xs text-slate-700'}
        >
          {message}
        </p>
      )}
    </div>
  );
}
