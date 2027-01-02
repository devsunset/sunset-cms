'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import {
  normalizePrimaryColor,
  validateBrandingFile,
  validateSiteName,
} from '@/features/site/branding/lib/branding-form';
import {
  PermissionDenied,
  PermissionSessionLoading,
} from '@/features/system/rbac/components/PermissionGate';
import { canPermission, useRbacSession } from '@/features/system/rbac/hooks/useRbacSession';
import { IconCheck, IconSave, IconTrash } from '@/shared/components/UiIcons';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, ErrorState, formatDateTimeDisplay, LoadingState } from '@sunset/ui';

type ApiResponse<T> = Readonly<{
  success: boolean;
  message?: string;
  data: T | null;
}>;

type Branding = Readonly<{
  siteName: string | null;
  primaryColor: string | null;
  logoUrl: string | null;
  faviconUrl: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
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

/**
 * 브랜딩 화면: 사이트 이름·대표 색·로고·파비콘을 바꾸면 공개 화면과
 * 관리자 화면에 반영된다. 빈 값은 설치 기본값으로 되돌아간다.
 */
export function BrandingPage() {
  const { session, loading: sessionLoading } = useRbacSession();
  const canRead = canPermission(session, 'SITE_BRANDING', 'READ');
  const canUpdate = canPermission(session, 'SITE_BRANDING', 'UPDATE');

  const [branding, setBranding] = useState<Branding | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [siteName, setSiteName] = useState('');
  const [primaryColor, setPrimaryColor] = useState('');
  const [saving, setSaving] = useState(false);
  const [busyFile, setBusyFile] = useState<'logo' | 'favicon' | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const faviconInputRef = useRef<HTMLInputElement | null>(null);

  const applyBranding = useCallback((next: Branding) => {
    setBranding(next);
    setSiteName(next.siteName ?? '');
    setPrimaryColor(next.primaryColor ?? '');
  }, []);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      applyBranding(await fetchJson<Branding>('/api/admin/site/branding'));
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : '브랜딩을 불러오지 못했습니다.');
    }
  }, [applyBranding]);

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
        resource="SITE_BRANDING"
        message="브랜딩 화면을 보려면 SITE_BRANDING 조회 권한이 필요합니다. 권한 부여 메뉴에서 위임받을 수 있습니다."
      />
    );
  }

  const showMessage = (text: string, error: boolean) => {
    setMessage(text);
    setIsError(error);
  };

  const saveText = async () => {
    const nameProblem = validateSiteName(siteName);
    if (nameProblem != null) {
      showMessage(nameProblem, true);
      return;
    }
    const color = normalizePrimaryColor(primaryColor);
    if (color === undefined) {
      showMessage('대표 색은 #RRGGBB 형식으로 입력해 주세요. 비워 두면 기본 색을 씁니다.', true);
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const next = await fetchJson<Branding>('/api/admin/site/branding', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          siteName: siteName.trim() === '' ? null : siteName.trim(),
          primaryColor: color,
        }),
      });
      applyBranding(next);
      showMessage(
        '저장했습니다. 공개 화면과 관리자 화면에 반영됩니다(최대 5초). 새로고침하면 관리자 상단 이름이 바뀝니다.',
        false,
      );
    } catch (e) {
      showMessage(e instanceof Error ? e.message : '저장에 실패했습니다.', true);
    } finally {
      setSaving(false);
    }
  };

  const uploadFile = async (kind: 'logo' | 'favicon', file: File | null) => {
    if (file == null) return;
    const problem = validateBrandingFile(file, kind);
    if (problem != null) {
      showMessage(problem, true);
      return;
    }
    setBusyFile(kind);
    setMessage(null);
    try {
      const form = new FormData();
      form.append('file', file);
      const next = await fetchJson<Branding>(`/api/admin/site/branding/${kind}`, {
        method: 'POST',
        body: form,
      });
      applyBranding(next);
      showMessage(
        kind === 'logo'
          ? '로고를 교체했습니다. 공개 화면 헤더와 관리자 화면에 반영됩니다(최대 5초).'
          : '파비콘을 교체했습니다. 공개 화면 브라우저 탭 아이콘에 반영됩니다(최대 5초).',
        false,
      );
    } catch (e) {
      showMessage(e instanceof Error ? e.message : '업로드에 실패했습니다.', true);
    } finally {
      setBusyFile(null);
      const input = kind === 'logo' ? logoInputRef.current : faviconInputRef.current;
      if (input != null) input.value = '';
    }
  };

  const deleteFile = async (kind: 'logo' | 'favicon') => {
    const ok = await confirmAction(
      kind === 'logo'
        ? '로고를 삭제하고 기본 마크로 되돌리시겠습니까?'
        : '파비콘을 삭제하고 기본 아이콘으로 되돌리시겠습니까?',
    );
    if (!ok) return;
    setBusyFile(kind);
    setMessage(null);
    try {
      const next = await fetchJson<Branding>(`/api/admin/site/branding/${kind}`, {
        method: 'DELETE',
      });
      applyBranding(next);
      showMessage('삭제했습니다. 기본값으로 되돌아갔습니다.', false);
    } catch (e) {
      showMessage(e instanceof Error ? e.message : '삭제에 실패했습니다.', true);
    } finally {
      setBusyFile(null);
    }
  };

  const previewName = siteName.trim() === '' ? 'SUNSET CMS' : siteName.trim();
  const previewColor = normalizePrimaryColor(primaryColor) ?? '#B08D57';

  return (
    <div className="space-y-4">
      <section aria-label="브랜딩" className="rounded-xl border bg-white p-4">
        <h2 className="text-base font-semibold text-slate-900">브랜딩</h2>
        <p className="mt-1 text-xs text-slate-500">
          사이트 이름·로고·파비콘·대표 색을 바꾸면 공개 화면(헤더·푸터·브라우저 탭)과 관리자
          화면에 반영됩니다. 비워 두면 설치할 때 정한 기본값을 씁니다.
        </p>
        {loadError != null && (
          <div className="mt-3">
            <ErrorState compact title={loadError} onRetry={() => void load()} />
          </div>
        )}
        {loadError == null && branding == null ? (
          <div className="mt-3">
            <LoadingState compact title="브랜딩을 불러오는 중…" />
          </div>
        ) : null}
        {branding != null && (
          <>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <div className="space-y-3">
                <div>
                  <label htmlFor="branding-site-name" className="text-sm font-medium text-slate-700">
                    사이트 이름
                  </label>
                  <input
                    id="branding-site-name"
                    className={`${INPUT_CLASS} mt-1`}
                    value={siteName}
                    maxLength={80}
                    placeholder="비워 두면 기본값(SUNSET CMS 또는 설치 이름)"
                    disabled={!canUpdate || saving}
                    onChange={(e) => setSiteName(e.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="branding-color" className="text-sm font-medium text-slate-700">
                    대표 색
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      aria-label="대표 색 선택"
                      className="h-10 w-12 shrink-0 cursor-pointer rounded-md border border-slate-300 bg-white p-1 disabled:cursor-not-allowed"
                      value={previewColor}
                      disabled={!canUpdate || saving}
                      onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                    />
                    <input
                      id="branding-color"
                      className={INPUT_CLASS}
                      value={primaryColor}
                      placeholder="#B08D57 (비워 두면 기본 색)"
                      disabled={!canUpdate || saving}
                      onChange={(e) => setPrimaryColor(e.target.value)}
                    />
                    {primaryColor !== '' && (
                      <Button
                        type="button"
                        variant="outline"
                        disabled={!canUpdate || saving}
                        onClick={() => setPrimaryColor('')}
                      >
                        기본 색
                      </Button>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    공개 화면 헤더 강조선과 주요 버튼 색에 적용됩니다.
                  </p>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs text-slate-500">
                    {lastChangedLabel(branding)}
                  </p>
                  <Button
                    type="button"
                    disabled={!canUpdate || saving}
                    onClick={() => void saveText()}
                  >
                    <IconSave className="mr-1" />
                    {saving ? '저장 중…' : '이름·색 저장'}
                  </Button>
                </div>
                {canUpdate ? null : (
                  <p className="text-xs text-amber-800">
                    수정 권한(SITE_BRANDING 수정)이 없어 조회만 할 수 있습니다.
                  </p>
                )}
              </div>

              <div aria-label="미리보기" className="rounded-lg border border-slate-200 bg-slate-50 p-4">
                <p className="text-xs font-medium text-slate-500">공개 화면 미리보기</p>
                <div
                  className="mt-3 flex items-center gap-3 border-b-2 bg-white px-4 py-3"
                  style={{ borderBottomColor: previewColor }}
                >
                  {branding.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={branding.logoUrl}
                      alt="현재 로고"
                      className="h-10 w-auto max-w-[160px] object-contain"
                    />
                  ) : (
                    <span
                      aria-hidden
                      className="flex h-10 w-10 items-center justify-center rounded-md text-sm font-bold text-white"
                      style={{ backgroundColor: previewColor }}
                    >
                      {previewName.slice(0, 1)}
                    </span>
                  )}
                  <span className="min-w-0 truncate text-base font-semibold text-slate-900">
                    {previewName}
                  </span>
                </div>
                <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                  {branding.faviconUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={branding.faviconUrl} alt="현재 파비콘" className="h-5 w-5 object-contain" />
                  ) : (
                    <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded bg-slate-200 text-[10px]">
                      기본
                    </span>
                  )}
                  <span className="truncate">
                    {previewName} — 브라우저 탭 제목·아이콘 미리보기
                  </span>
                </div>
              </div>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2">
              <FileCard
                title="로고"
                description="PNG·JPEG·GIF·WebP, 최대 1MB, 가로·세로 2048px 이하. SVG는 지원하지 않습니다."
                currentUrl={branding.logoUrl}
                emptyText="기본 마크 사용 중"
                busy={busyFile === 'logo'}
                canUpdate={canUpdate}
                inputRef={logoInputRef}
                onSelect={(file) => void uploadFile('logo', file)}
                onDelete={() => void deleteFile('logo')}
              />
              <FileCard
                title="파비콘"
                description="PNG·JPEG·GIF·WebP·ICO, 최대 256KB, 가로·세로 512px 이하. 정사각형 이미지를 권장합니다."
                currentUrl={branding.faviconUrl}
                emptyText="기본 아이콘 사용 중"
                busy={busyFile === 'favicon'}
                canUpdate={canUpdate}
                inputRef={faviconInputRef}
                onSelect={(file) => void uploadFile('favicon', file)}
                onDelete={() => void deleteFile('favicon')}
              />
            </div>
          </>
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

function FileCard({
  title,
  description,
  currentUrl,
  emptyText,
  busy,
  canUpdate,
  inputRef,
  onSelect,
  onDelete,
}: Readonly<{
  title: string;
  description: string;
  currentUrl: string | null;
  emptyText: string;
  busy: boolean;
  canUpdate: boolean;
  inputRef: React.RefObject<HTMLInputElement | null>;
  onSelect: (file: File | null) => void;
  onDelete: () => void;
}>) {
  return (
    <div className="rounded-lg border border-slate-200 p-4">
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
      <div className="mt-3 flex h-16 items-center justify-center rounded-md bg-slate-50 px-3">
        {currentUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={currentUrl} alt={`현재 ${title}`} className="max-h-12 w-auto object-contain" />
        ) : (
          <span className="text-xs text-slate-500">{emptyText}</span>
        )}
      </div>
      <div className="mt-3 flex items-center justify-end gap-2">
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/gif,image/webp,image/x-icon,.ico"
          className="sr-only"
          aria-label={`${title} 파일 선택`}
          disabled={!canUpdate || busy}
          onChange={(e) => onSelect(e.target.files?.[0] ?? null)}
        />
        {currentUrl && (
          <Button type="button" variant="outline" disabled={!canUpdate || busy} onClick={onDelete}>
            <IconTrash className="mr-1" />
            삭제
          </Button>
        )}
        <Button
          type="button"
          disabled={!canUpdate || busy}
          onClick={() => inputRef.current?.click()}
        >
          {uploadButtonLabel(busy, currentUrl, title)}
        </Button>
      </div>
    </div>
  );
}

function lastChangedLabel(branding: Branding): string {
  if (branding.updatedAt == null) return '아직 변경한 적이 없습니다.';
  const actor = branding.updatedBy ? ` · ${branding.updatedBy}` : '';
  return `마지막 변경 ${formatDateTimeDisplay(branding.updatedAt)}${actor}`;
}

function uploadButtonLabel(
  busy: boolean,
  currentUrl: string | null,
  title: string,
): string {
  if (busy) return '처리 중…';
  return currentUrl ? `${title} 교체` : `${title} 업로드`;
}
