'use client';

import {
  type DragEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Columns2,
  Eye,
  FileText,
  Globe,
  History,
  Home,
  Menu,
  Monitor,
  Smartphone,
  Tablet,
} from 'lucide-react';

import { CssThemeGuideModal } from '@/features/site/css-themes/components/CssThemeGuideModal';
import {
  CssThemeLivePreviewModal,
  type CssThemeLivePreviewTarget,
} from '@/features/site/css-themes/components/CssThemeLivePreviewModal';
import {
  CssThemePreview,
  PREVIEW_DEVICE_OPTIONS,
  type PreviewCompareMode,
  type PreviewDevice,
} from '@/features/site/css-themes/components/CssThemePreview';
import { findUnknownSelectors } from '@/features/site/css-themes/lib/css-theme-guide';
import {
  buildKeyListTemplate,
  CSS_THEME_KEYS,
  cssColorValue,
  findUnknownKeys,
  parseCssVariables,
  resolvePreviewVariables,
} from '@/features/site/css-themes/lib/css-theme-keys';
import {
  SAMPLE_CSS_THEMES,
  type SampleCssTheme,
} from '@/features/site/css-themes/lib/sample-themes';
import {
  applyCssTheme,
  createCssTheme,
  deleteCssTheme,
  fetchAppliedCssThemeCss,
  fetchCssThemeContentTarget,
  fetchCssThemeMenuTargets,
  fetchCssThemes,
  fetchCssThemeVersions,
  rollbackCssTheme,
  unapplyCssTheme,
  updateCssTheme,
  validateCssTheme,
} from '@/features/site/css-themes/services/css-themes';
import {
  CSS_THEME_SCOPE_LABEL,
  CSS_THEME_SOURCE_LABEL,
  type CssThemeApplication,
  type CssThemeContentTarget,
  type CssThemeItem,
  type CssThemeKeyDef,
  type CssThemeMenuTarget,
  type CssThemeScope,
  type CssThemeSource,
  type CssThemeVersionItem,
} from '@/features/site/css-themes/types';
import {
  canPermission,
  useRbacSession,
} from '@/features/system/rbac/hooks/useRbacSession';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { confirmAction } from '@/shared/lib/confirm-action';
import { copyText } from '@/shared/lib/copy-text';

import { isApiError } from '@sunset/api-common';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  formatDateTimeDisplay,
  Input,
  LoadingState,
  Select,
} from '@sunset/ui';

const RESOURCE = 'SITE_CSS_THEME';
const MAX_CSS_BYTES = 512 * 1024;

type Selection =
  | Readonly<{ kind: 'sample'; code: string }>
  | Readonly<{ kind: 'theme'; id: number }>;

type GalleryFilter = 'ALL' | 'SAMPLE' | 'UPLOADED' | 'APPLIED';
type GallerySort = 'RECENT' | 'NAME';

type EditorBaseline = Readonly<{
  name: string;
  description: string;
  cssText: string;
}>;

const EMPTY_BASELINE: EditorBaseline = {
  name: '',
  description: '',
  cssText: '',
};

const DEVICE_ICON = {
  DESKTOP: Monitor,
  TABLET: Tablet,
  MOBILE: Smartphone,
} as const;

const COMPARE_OPTIONS: ReadonlyArray<
  Readonly<{ value: PreviewCompareMode; label: string; icon: typeof Eye }>
> = [
  { value: 'BEFORE', label: '적용 전', icon: History },
  { value: 'SPLIT', label: '비교', icon: Columns2 },
  { value: 'AFTER', label: '적용 후', icon: Eye },
];

const SCOPE_ICON = {
  ALL: Globe,
  MAIN: Home,
  MENU: Menu,
  POST: FileText,
} as const;

const SCOPE_OPTIONS: ReadonlyArray<
  Readonly<{ value: CssThemeScope; label: string; hint: string }>
> = [
  { value: 'ALL', label: '전체', hint: '공개 사이트 모든 화면에 적용합니다.' },
  { value: 'MAIN', label: '메인', hint: '홈(메인) 화면에만 적용합니다.' },
  {
    value: 'MENU',
    label: '메뉴',
    hint: '선택한 메뉴와 그 하위 화면에 적용합니다.',
  },
  {
    value: 'POST',
    label: '게시물',
    hint: 'slug로 지정한 게시물 한 건에만 적용합니다.',
  },
];

function downloadCssFile(fileName: string, cssText: string) {
  const blob = new Blob([cssText], { type: 'text/css;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.click();
  URL.revokeObjectURL(url);
}

/** 403이면 권한 사유를, 그 외에는 오류 메시지를 표시 문구로 만든다. */
function errorReason(
  error: unknown,
  forbiddenPrefix: string,
  fallback: string,
): string {
  if (isApiError(error) && error.status === 403)
    return `${forbiddenPrefix} ${error.message}`;
  return error instanceof Error && error.message ? error.message : fallback;
}

function applicationLabel(application: CssThemeApplication): string {
  const scope = CSS_THEME_SCOPE_LABEL[application.scope] ?? application.scope;
  const target =
    application.targetLabel?.trim() || application.targetKey?.trim();
  return target ? `${scope} · ${target}` : scope;
}

export function CssThemesManagementPage() {
  const { session } = useRbacSession();
  const { push: pushToast } = useToast();
  const canCreate = canPermission(session, RESOURCE, 'CREATE');
  const canUpdate = canPermission(session, RESOURCE, 'UPDATE');
  const canDelete = canPermission(session, RESOURCE, 'DELETE');

  const [themes, setThemes] = useState<readonly CssThemeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const keyDefs: readonly CssThemeKeyDef[] = CSS_THEME_KEYS;
  const [selection, setSelection] = useState<Selection>({
    kind: 'sample',
    code: SAMPLE_CSS_THEMES[0].code,
  });
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [galleryQuery, setGalleryQuery] = useState('');
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('ALL');
  const [gallerySort, setGallerySort] = useState<GallerySort>('RECENT');

  const [device, setDevice] = useState<PreviewDevice>('DESKTOP');
  const [compareMode, setCompareMode] = useState<PreviewCompareMode>('AFTER');

  const [applyScope, setApplyScope] = useState<CssThemeScope>('ALL');
  const [menuTarget, setMenuTarget] = useState('');
  const [postTarget, setPostTarget] = useState('');
  const [menuOptions, setMenuOptions] = useState<readonly CssThemeMenuTarget[]>(
    [],
  );
  const [menuOptionsError, setMenuOptionsError] = useState<string | null>(null);
  const [contentTarget, setContentTarget] =
    useState<CssThemeContentTarget | null>(null);
  const [contentTargetError, setContentTargetError] = useState<string | null>(
    null,
  );

  // 적용 전 비교 기준(선택 범위·대상에 지금 적용 중인 테마)
  const [beforeCss, setBeforeCss] = useState<Readonly<{
    cssText: string;
    label: string;
  }> | null>(null);
  const [beforeNotice, setBeforeNotice] = useState<string | null>(null);
  const beforeSeqRef = useRef(0);

  // 편집기(업로드·붙여넣기·직접 편집 공용)
  const [editorThemeId, setEditorThemeId] = useState<number | null>(null);
  const [editorName, setEditorName] = useState('');
  const [editorDescription, setEditorDescription] = useState('');
  const [editorCss, setEditorCss] = useState('');
  const [editorSource, setEditorSource] = useState<CssThemeSource>('MANUAL');
  // 편집을 열 때의 원본(baseline)과 버전. dirty 판정과 동시성 검사 기준.
  const [editorBaseline, setEditorBaseline] =
    useState<EditorBaseline>(EMPTY_BASELINE);
  const [editorVersion, setEditorVersion] = useState<number | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);

  const [versions, setVersions] = useState<readonly CssThemeVersionItem[]>([]);
  const [versionsLoading, setVersionsLoading] = useState(false);
  const [versionsError, setVersionsError] = useState<string | null>(null);
  const [keyQuery, setKeyQuery] = useState('');
  const [guideOpen, setGuideOpen] = useState(false);
  const [livePreview, setLivePreview] =
    useState<CssThemeLivePreviewTarget | null>(null);

  const notifyError = useCallback(
    (error: unknown, fallback: string) => {
      pushToast({
        title:
          error instanceof Error && error.message ? error.message : fallback,
        variant: 'destructive',
      });
    },
    [pushToast],
  );

  const loadThemes = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchCssThemes();
      setThemes(list);
      setLoadError(null);
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'CSS 테마 목록을 불러오지 못했습니다.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMenuOptions = useCallback(async () => {
    try {
      // 메뉴 조회 권한이 아니라 테마 권한 전용 엔드포인트를 쓴다.
      setMenuOptions(await fetchCssThemeMenuTargets());
      setMenuOptionsError(null);
    } catch (error) {
      setMenuOptions([]);
      setMenuOptionsError(
        errorReason(
          error,
          '메뉴 목록을 조회할 권한이 없습니다.',
          '메뉴 목록을 불러오지 못했습니다.',
        ),
      );
    }
  }, []);

  useEffect(() => {
    void loadThemes();
    void loadMenuOptions();
  }, [loadThemes, loadMenuOptions]);

  const selectedSample: SampleCssTheme | null =
    selection.kind === 'sample'
      ? (SAMPLE_CSS_THEMES.find((sample) => sample.code === selection.code) ??
        null)
      : null;
  const selectedTheme: CssThemeItem | null =
    selection.kind === 'theme'
      ? (themes.find((theme) => theme.id === selection.id) ?? null)
      : null;

  // 편집을 열 때의 원본(baseline)과 달라졌을 때만 편집 중으로 본다.
  // 기존 테마를 열기만 한 상태는 dirty가 아니며, 미리보기는 선택 테마다.
  const editorDirty =
    editorName.trim() !== editorBaseline.name.trim() ||
    editorDescription.trim() !== editorBaseline.description.trim() ||
    editorCss !== editorBaseline.cssText;
  const previewCssText = editorDirty
    ? editorCss
    : (selectedTheme?.cssText ?? selectedSample?.cssText ?? '');
  const previewName = editorDirty
    ? editorName.trim() || '편집 중인 테마'
    : (selectedTheme?.name ?? selectedSample?.name ?? '');
  let previewSourceLabel = '선택한 샘플 테마';
  if (editorDirty) previewSourceLabel = '편집 중 · 저장 전 내용';
  else if (selectedTheme != null)
    previewSourceLabel = `선택한 등록 테마 v${selectedTheme.versionNo}`;

  // 실제 사이트 미리보기: 저장된 등록 테마만 해시로 강제 적용해 연다.
  const openLivePreview = () => {
    if (selectedTheme == null) {
      setLivePreview({
        name: previewName || '샘플 테마',
        hash: null,
        unavailableReason:
          '샘플 테마는 먼저 등록·저장해야 실제 사이트에서 미리 볼 수 있습니다.',
      });
      return;
    }
    setLivePreview({
      name: selectedTheme.name,
      versionNo: selectedTheme.versionNo,
      hash: selectedTheme.contentHash ?? null,
      unsavedNotice: editorDirty
        ? '저장 전 변경은 반영되지 않고 저장된 버전 기준으로 엽니다.'
        : null,
      unavailableReason:
        selectedTheme.contentHash == null
          ? '저장된 테마 해시를 불러오지 못했습니다. 목록을 새로고침해 주세요.'
          : null,
    });
  };

  /*
   * 적용 전 기준: 선택한 범위·대상에 지금 실제로 적용 중인 테마를
   * /preview 해석 API로 조회한다(전체 범위 기준으로 고정하지 않는다).
   * 대상을 고르지 않았으면 비교할 수 없음을 안내하고, 늦게 도착한
   * 응답이 최신 선택을 덮지 않게 순번으로 경합을 막는다.
   */
  useEffect(() => {
    const seq = beforeSeqRef.current + 1;
    beforeSeqRef.current = seq;
    const isStale = () => beforeSeqRef.current !== seq;
    // eslint-disable-next-line security/detect-object-injection -- 범위는 고정 유니온 타입이다.
    const scopeLabel = CSS_THEME_SCOPE_LABEL[applyScope];

    const resolve = async (): Promise<{
      target: { menuId?: number; contentId?: number; home?: boolean };
      targetLabel: string;
    } | null> => {
      if (applyScope === 'ALL') return { target: {}, targetLabel: '전체' };
      if (applyScope === 'MAIN')
        return { target: { home: true }, targetLabel: '메인' };
      if (applyScope === 'MENU') {
        const menuId = Number(menuTarget);
        if (!Number.isInteger(menuId) || menuId <= 0) {
          setBeforeCss(null);
          setBeforeNotice(
            '메뉴를 선택하면 그 메뉴에 지금 적용 중인 테마와 비교할 수 있습니다.',
          );
          return null;
        }
        const option = menuOptions.find((item) => item.id === menuId);
        return {
          target: { menuId },
          targetLabel: option?.label ?? `메뉴 ${menuId}`,
        };
      }
      const slug = postTarget.trim().replace(/^\/+/, '');
      if (slug.length === 0) {
        setContentTarget(null);
        setContentTargetError(null);
        setBeforeCss(null);
        setBeforeNotice(
          '게시물 slug를 입력하면 그 게시물에 지금 적용 중인 테마와 비교할 수 있습니다.',
        );
        return null;
      }
      try {
        const found = await fetchCssThemeContentTarget(slug);
        if (isStale()) return null;
        setContentTarget(found);
        setContentTargetError(null);
        if (found == null) {
          setBeforeCss(null);
          setBeforeNotice(
            `slug '${slug}'인 게시물을 찾을 수 없어 적용 전 기준을 정할 수 없습니다.`,
          );
          return null;
        }
        return {
          target: { contentId: found.id },
          targetLabel: `${found.title} (${found.slug})`,
        };
      } catch (error) {
        if (isStale()) return null;
        setContentTarget(null);
        const reason = errorReason(
          error,
          '게시물 대상을 조회할 권한이 없습니다.',
          '게시물 대상을 조회하지 못했습니다.',
        );
        setContentTargetError(reason);
        setBeforeCss(null);
        setBeforeNotice(reason);
        return null;
      }
    };

    // slug 타이핑 중 매 글자 조회하지 않게 짧게 디바운스한다.
    const timer = globalThis.setTimeout(
      () => {
        void (async () => {
          const resolved = await resolve();
          if (resolved == null || isStale()) return;
          try {
            const applied = await fetchAppliedCssThemeCss(resolved.target);
            if (isStale()) return;
            const themeSuffix = applied.themeName
              ? ` · ${applied.themeName}`
              : '';
            setBeforeCss({
              cssText: applied.cssText,
              label:
                applied.cssText.trim().length > 0
                  ? `${scopeLabel} · ${resolved.targetLabel}에 적용 중${themeSuffix}`
                  : `${scopeLabel} · ${resolved.targetLabel}에 적용된 테마 없음(기본 디자인)`,
            });
            setBeforeNotice(null);
          } catch (error) {
            if (isStale()) return;
            setBeforeCss(null);
            setBeforeNotice(
              errorReason(
                error,
                '적용 중인 테마를 조회할 권한이 없습니다.',
                '적용 중인 테마를 불러오지 못했습니다.',
              ),
            );
          }
        })();
      },
      applyScope === 'POST' ? 400 : 0,
    );
    return () => globalThis.clearTimeout(timer);
    // themes가 바뀌면(적용·해제 후) 적용 전 기준도 다시 조회한다.
  }, [applyScope, menuTarget, postTarget, menuOptions, themes]);

  const beforeAvailable = beforeCss != null;
  const effectiveCompareMode: PreviewCompareMode = beforeAvailable
    ? compareMode
    : 'AFTER';

  const knownKeySet = useMemo(
    () => new Set(keyDefs.map((def) => def.key)),
    [keyDefs],
  );
  const editorUnknownKeys = useMemo(
    () => findUnknownKeys(editorCss, knownKeySet),
    [editorCss, knownKeySet],
  );
  const editorUnknownSelectors = useMemo(
    () => findUnknownSelectors(editorCss),
    [editorCss],
  );
  const editorKnownCount = useMemo(
    () =>
      [...parseCssVariables(editorCss).keys()].filter((key) =>
        knownKeySet.has(key),
      ).length,
    [editorCss, knownKeySet],
  );

  const appliedSummary = useMemo(
    () =>
      themes.flatMap((theme) =>
        theme.applications.map((application) => ({ theme, application })),
      ),
    [themes],
  );

  const loadVersions = useCallback(async (themeId: number) => {
    setVersionsLoading(true);
    setVersionsError(null);
    try {
      setVersions(await fetchCssThemeVersions(themeId));
    } catch (error) {
      setVersions([]);
      setVersionsError(
        error instanceof Error
          ? error.message
          : '버전 이력을 불러오지 못했습니다.',
      );
    } finally {
      setVersionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selection.kind === 'theme') void loadVersions(selection.id);
    else setVersions([]);
  }, [selection, loadVersions, themes]);

  const scrollToEditor = () => {
    editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openEditor = (input: {
    themeId: number | null;
    name: string;
    description: string;
    cssText: string;
    source: CssThemeSource;
    versionNo?: number | null;
  }) => {
    setEditorThemeId(input.themeId);
    setEditorName(input.name);
    setEditorDescription(input.description);
    setEditorCss(input.cssText);
    setEditorSource(input.source);
    // dirty 판정 원본과 동시성 검사용 버전을 편집을 열 때 보관한다.
    setEditorBaseline({
      name: input.name,
      description: input.description,
      cssText: input.cssText,
    });
    setEditorVersion(input.versionNo ?? null);
    scrollToEditor();
  };

  const resetEditor = () => {
    setEditorThemeId(null);
    setEditorName('');
    setEditorDescription('');
    setEditorCss('');
    setEditorSource('MANUAL');
    setEditorBaseline(EMPTY_BASELINE);
    setEditorVersion(null);
  };

  /** 409(동시 수정)면 목록을 새로고침하고 다시 편집하라고 알린다. */
  const handleConflict = useCallback(
    async (error: unknown): Promise<boolean> => {
      if (!isApiError(error) || error.status !== 409) return false;
      pushToast({
        title:
          '다른 사용자가 먼저 수정했습니다. 목록을 새로고침했으니 테마를 다시 열어 편집하세요.',
        variant: 'warning',
      });
      await loadThemes();
      return true;
    },
    [loadThemes, pushToast],
  );

  const readCssFile = useCallback(
    async (file: File) => {
      if (
        !file.name.toLowerCase().endsWith('.css') &&
        file.type !== 'text/css'
      ) {
        pushToast({
          title: 'CSS 파일(.css)만 업로드할 수 있습니다.',
          variant: 'warning',
        });
        return;
      }
      if (file.size > MAX_CSS_BYTES) {
        pushToast({
          title: 'CSS 파일은 512KB 이하만 업로드할 수 있습니다.',
          variant: 'warning',
        });
        return;
      }
      const text = await file.text();
      setEditorThemeId(null);
      setEditorVersion(null);
      setEditorBaseline(EMPTY_BASELINE);
      setEditorSource('UPLOAD');
      setEditorCss(text);
      if (editorName.trim().length === 0) {
        setEditorName(file.name.replace(/\.css$/i, ''));
      }
      pushToast({
        title: `${file.name} 파일을 불러왔습니다. 내용을 확인하고 저장하세요.`,
      });
    },
    [editorName, pushToast],
  );

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) void readCssFile(file);
  };

  const pasteFromClipboard = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text.trim().length === 0) {
        pushToast({
          title: '클립보드에 붙여넣을 CSS가 없습니다.',
          variant: 'warning',
        });
        return;
      }
      setEditorThemeId(null);
      setEditorVersion(null);
      setEditorBaseline(EMPTY_BASELINE);
      setEditorSource('MANUAL');
      setEditorCss(text);
      pushToast({ title: '클립보드 CSS를 붙여넣었습니다.' });
    } catch {
      pushToast({
        title:
          '클립보드를 읽지 못했습니다. 편집기에 직접 붙여넣어 주세요(Ctrl+V).',
        variant: 'warning',
      });
    }
  };

  const saveEditor = async () => {
    const name = editorName.trim();
    if (name.length === 0) {
      pushToast({ title: '테마 이름을 입력하세요.', variant: 'warning' });
      return;
    }
    if (editorCss.trim().length === 0) {
      pushToast({ title: 'CSS 내용을 입력하세요.', variant: 'warning' });
      return;
    }
    const unknownAll = [...editorUnknownKeys, ...editorUnknownSelectors];
    if (unknownAll.length > 0) {
      const ok = await confirmAction(
        `알 수 없는 키 ${unknownAll.length}개(${unknownAll.join(', ')})는 공개 화면 요소와 맞지 않을 수 있습니다. 그래도 저장하시겠습니까?`,
      );
      if (!ok) return;
    }
    setBusyAction('save');
    try {
      const validationErrors = await validateCssTheme(editorCss);
      if (validationErrors.length > 0) {
        pushToast({
          title: `CSS 검사 오류 ${validationErrors.length}건: ${validationErrors.join(' ')}`,
          variant: 'warning',
        });
        return;
      }
      if (editorThemeId == null) {
        const created = await createCssTheme({
          name,
          description: editorDescription.trim() || null,
          cssText: editorCss,
          source: editorSource,
        });
        pushToast({ title: '테마를 등록했습니다.' });
        if (created != null) setSelection({ kind: 'theme', id: created.id });
      } else {
        await updateCssTheme(editorThemeId, {
          name,
          description: editorDescription.trim() || null,
          cssText: editorCss,
          source: editorSource,
          expectedVersion: editorVersion,
        });
        pushToast({ title: '테마를 저장했습니다. 새 버전이 기록됩니다.' });
        setSelection({ kind: 'theme', id: editorThemeId });
      }
      resetEditor();
      await loadThemes();
    } catch (error) {
      if (!(await handleConflict(error)))
        notifyError(error, '테마 저장에 실패했습니다.');
    } finally {
      setBusyAction(null);
    }
  };

  const resolveApplyTarget = (): string | null | undefined => {
    if (applyScope === 'MENU') {
      const target = menuTarget.trim();
      if (target.length === 0) {
        pushToast({ title: '적용할 메뉴를 선택하세요.', variant: 'warning' });
        return undefined;
      }
      return target;
    }
    if (applyScope === 'POST') {
      const target = postTarget.trim().replace(/^\/+/, '');
      if (target.length === 0) {
        pushToast({
          title: '적용할 게시물 slug를 입력하세요.',
          variant: 'warning',
        });
        return undefined;
      }
      return target;
    }
    return null;
  };

  /** 선택 테마(샘플은 먼저 복사본 등록)를 현재 범위에 적용한다. */
  const applySelected = async () => {
    const targetKey = resolveApplyTarget();
    if (targetKey === undefined) return;
    // eslint-disable-next-line security/detect-object-injection -- 범위는 고정 유니온 타입이다.
    const scopeLabel = CSS_THEME_SCOPE_LABEL[applyScope];
    const ok = await confirmAction(
      `'${previewName}' 테마를 ${scopeLabel} 범위에 적용하시겠습니까? 공개 화면에 바로 반영됩니다.`,
    );
    if (!ok) return;
    setBusyAction('apply');
    try {
      let themeId = selectedTheme?.id ?? null;
      if (themeId == null && selectedSample != null) {
        const existing = themes.find(
          (theme) =>
            theme.source === 'SAMPLE' &&
            theme.name === selectedSample.name &&
            theme.cssText === selectedSample.cssText,
        );
        if (existing != null) {
          themeId = existing.id;
          setSelection({ kind: 'theme', id: existing.id });
        }
      }
      if (themeId == null && selectedSample != null) {
        const created = await createCssTheme({
          name: selectedSample.name,
          description: selectedSample.description,
          cssText: selectedSample.cssText,
          source: 'SAMPLE',
        });
        if (created == null)
          throw new Error('샘플 테마 등록 결과를 확인하지 못했습니다.');
        themeId = created.id;
        setSelection({ kind: 'theme', id: created.id });
      }
      if (themeId == null) throw new Error('적용할 테마를 먼저 선택하세요.');
      await applyCssTheme(themeId, { scope: applyScope, targetKey });
      pushToast({ title: `${scopeLabel} 범위에 테마를 적용했습니다.` });
      await loadThemes();
    } catch (error) {
      notifyError(error, '테마 적용에 실패했습니다.');
    } finally {
      setBusyAction(null);
    }
  };

  const unapply = async (
    theme: CssThemeItem,
    application: CssThemeApplication,
  ) => {
    const ok = await confirmAction(
      `'${theme.name}' 테마의 ${applicationLabel(application)} 적용을 해제하시겠습니까?`,
    );
    if (!ok) return;
    setBusyAction(
      `unapply-${theme.id}-${application.scope}-${application.targetKey ?? ''}`,
    );
    try {
      await unapplyCssTheme(theme.id, {
        scope: application.scope,
        targetKey: application.targetKey ?? null,
        targetId: application.targetId ?? null,
      });
      pushToast({ title: '적용을 해제했습니다.' });
      await loadThemes();
    } catch (error) {
      notifyError(error, '적용 해제에 실패했습니다.');
    } finally {
      setBusyAction(null);
    }
  };

  const removeTheme = async (theme: CssThemeItem) => {
    const appliedNote =
      theme.applications.length > 0
        ? ` 현재 ${theme.applications.map(applicationLabel).join(', ')} 범위에 적용 중이라 먼저 적용을 해제해야 삭제할 수 있습니다.`
        : '';
    const ok = await confirmAction(
      `'${theme.name}' 테마를 삭제하시겠습니까?${appliedNote}`,
    );
    if (!ok) return;
    setBusyAction(`delete-${theme.id}`);
    try {
      await deleteCssTheme(theme.id);
      pushToast({ title: '테마를 삭제했습니다.' });
      if (selection.kind === 'theme' && selection.id === theme.id) {
        setSelection({ kind: 'sample', code: SAMPLE_CSS_THEMES[0].code });
      }
      if (editorThemeId === theme.id) resetEditor();
      await loadThemes();
    } catch (error) {
      notifyError(error, '테마 삭제에 실패했습니다.');
    } finally {
      setBusyAction(null);
    }
  };

  const rollback = async (version: CssThemeVersionItem) => {
    if (selectedTheme == null) return;
    const ok = await confirmAction(
      `'${selectedTheme.name}' 테마를 v${version.versionNo} 내용으로 되돌리시겠습니까? 새 버전으로 기록됩니다.`,
    );
    if (!ok) return;
    setBusyAction(`rollback-${version.versionNo}`);
    try {
      await rollbackCssTheme(
        selectedTheme.id,
        version.versionNo,
        selectedTheme.versionNo,
      );
      pushToast({ title: `v${version.versionNo} 내용으로 되돌렸습니다.` });
      await loadThemes();
    } catch (error) {
      if (!(await handleConflict(error)))
        notifyError(error, '롤백에 실패했습니다.');
    } finally {
      setBusyAction(null);
    }
  };

  const copyKeyList = async () => {
    const ok = await copyText(buildKeyListTemplate(keyDefs));
    pushToast(
      ok
        ? { title: `허용 키 ${keyDefs.length}개 템플릿을 복사했습니다.` }
        : {
            title: '복사에 실패했습니다. 브라우저 권한을 확인하세요.',
            variant: 'warning',
          },
    );
  };

  const galleryItems = useMemo(() => {
    const query = galleryQuery.trim().toLowerCase();
    // 시드된 샘플 테마와 내장 샘플 카드가 같은 이름·본문이면 카드 한 장으로 합친다.
    const seededSampleIds = new Set(
      themes
        .filter(
          (theme) =>
            theme.source === 'SAMPLE' &&
            SAMPLE_CSS_THEMES.some(
              (sample) =>
                sample.name === theme.name && sample.cssText === theme.cssText,
            ),
        )
        .map((theme) => theme.id),
    );
    const samples = SAMPLE_CSS_THEMES.map((sample) => {
      const seeded = themes.find(
        (theme) =>
          theme.source === 'SAMPLE' &&
          theme.name === sample.name &&
          theme.cssText === sample.cssText,
      );
      return {
        kind: 'sample' as const,
        sample,
        theme: null as CssThemeItem | null,
        name: sample.name,
        description: sample.description,
        cssText: sample.cssText,
        applied: (seeded?.applications.length ?? 0) > 0,
        updatedAt: seeded?.updatedAt ?? seeded?.createdAt ?? '',
      };
    });
    const uploaded = themes
      .filter((theme) => !seededSampleIds.has(theme.id))
      .map((theme) => ({
        kind: 'theme' as const,
        sample: null as SampleCssTheme | null,
        theme,
        name: theme.name,
        description: theme.description ?? '',
        cssText: theme.cssText,
        applied: theme.applications.length > 0,
        updatedAt: theme.updatedAt ?? theme.createdAt ?? '',
      }));
    const filtered = [...samples, ...uploaded].filter((item) => {
      if (galleryFilter === 'SAMPLE' && item.kind !== 'sample') return false;
      if (galleryFilter === 'UPLOADED' && item.kind !== 'theme') return false;
      if (galleryFilter === 'APPLIED' && !item.applied) return false;
      if (
        query.length > 0 &&
        !`${item.name} ${item.description}`.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
    return filtered.sort((a, b) =>
      gallerySort === 'NAME'
        ? a.name.localeCompare(b.name, 'ko')
        : b.updatedAt.localeCompare(a.updatedAt),
    );
  }, [themes, galleryQuery, galleryFilter, gallerySort]);

  const filteredKeyDefs = useMemo(() => {
    const query = keyQuery.trim().toLowerCase();
    if (query.length === 0) return keyDefs;
    return keyDefs.filter((def) =>
      `${def.key} ${def.label} ${def.group} ${def.description}`
        .toLowerCase()
        .includes(query),
    );
  }, [keyDefs, keyQuery]);

  const canApplySelected =
    selectedTheme == null ? canCreate && canUpdate : canUpdate;

  let appliedSummaryView: ReactNode;
  if (loading) {
    appliedSummaryView = (
      <span className="text-muted-foreground text-xs">불러오는 중…</span>
    );
  } else if (appliedSummary.length === 0) {
    appliedSummaryView = (
      <span className="text-muted-foreground text-xs">
        적용된 테마가 없습니다. 기본 디자인이 표시됩니다.
      </span>
    );
  } else {
    appliedSummaryView = appliedSummary.map(({ theme, application }) => (
      <span
        key={`${theme.id}-${application.scope}-${application.targetKey ?? ''}`}
        className="inline-flex items-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 py-0.5 pr-1 pl-2.5 text-xs font-semibold text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950 dark:text-emerald-200"
      >
        {theme.name} · {applicationLabel(application)}
        <Button
          type="button"
          size="sm"
          variant="ghost"
          className="h-6 min-w-0 rounded-full px-2 text-[11px] text-emerald-800 shadow-none hover:bg-emerald-100 hover:text-emerald-900 dark:text-emerald-200 dark:hover:bg-emerald-900"
          disabled={!canUpdate || busyAction != null}
          onClick={() => void unapply(theme, application)}
          aria-label={`${theme.name} ${applicationLabel(application)} 적용 해제`}
        >
          해제
        </Button>
      </span>
    ));
  }

  let applyHint: string | null = null;
  if (editorDirty)
    applyHint = '편집 중인 테마는 먼저 저장한 뒤 적용할 수 있습니다.';
  else if (selectedSample != null)
    applyHint = '샘플은 복사본으로 등록된 뒤 적용됩니다.';
  let saveButtonLabel =
    editorThemeId == null ? '테마 등록' : '새 버전으로 저장';
  if (busyAction === 'save') saveButtonLabel = '저장 중…';

  let versionsView: ReactNode;
  if (selectedTheme == null) {
    versionsView = (
      <EmptyState
        compact
        title="등록 테마를 선택하면 버전 이력이 표시됩니다."
        description="샘플은 버전 이력이 없습니다. 적용하면 복사본으로 등록되어 이력이 쌓입니다."
      />
    );
  } else if (versionsLoading) {
    versionsView = <LoadingState compact title="버전 이력을 불러오는 중…" />;
  } else if (versionsError != null) {
    versionsView = (
      <ErrorState
        compact
        title={versionsError}
        onRetry={() => void loadVersions(selectedTheme.id)}
      />
    );
  } else if (versions.length === 0) {
    versionsView = <EmptyState compact title="버전 이력이 없습니다." />;
  } else {
    versionsView = (
      <div className="border-border overflow-hidden rounded-lg border">
        {[...versions]
          .sort((a, b) => b.versionNo - a.versionNo)
          .map((version) => {
            const isCurrent =
              version.current ?? version.versionNo === selectedTheme.versionNo;
            return (
              <div
                key={version.versionNo}
                className="border-border flex flex-wrap items-center gap-2 border-b px-3 py-2.5 last:border-b-0"
              >
                <span className="text-foreground text-sm font-semibold">
                  v{version.versionNo}
                </span>
                {isCurrent ? (
                  <Badge variant="success" dot>
                    현재 버전
                  </Badge>
                ) : null}
                <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs">
                  {version.createdAt
                    ? formatDateTimeDisplay(version.createdAt)
                    : ''}
                  {version.createdBy ? ` · ${version.createdBy}` : ''}
                  {version.note ? ` · ${version.note}` : ''}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    downloadCssFile(
                      `css-theme-${selectedTheme.id}-v${version.versionNo}.css`,
                      version.cssText,
                    )
                  }
                >
                  다운로드
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={isCurrent || !canUpdate || busyAction != null}
                  onClick={() => void rollback(version)}
                >
                  {busyAction === `rollback-${version.versionNo}`
                    ? '복원 중…'
                    : '이 버전으로 복원'}
                </Button>
              </div>
            );
          })}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-muted-foreground mr-auto min-w-[min(100%,20rem)] flex-1 text-[13px] leading-snug">
          공개 사이트 디자인을 CSS 테마 파일로 교체합니다. 샘플을 내려받아
          수정하거나 직접 업로드해 전체·메인·메뉴·게시물 범위에 적용하세요.
        </p>
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setGuideOpen(true)}
          >
            작성 가이드 보기
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void copyKeyList()}
          >
            키 목록 복사
          </Button>
          <Button
            type="button"
            disabled={!canCreate}
            onClick={() => {
              resetEditor();
              scrollToEditor();
            }}
          >
            새 테마 업로드
          </Button>
        </div>
      </div>

      {/* 현재 적용 현황 */}
      <section
        className="border-border bg-card rounded-lg border p-4"
        aria-label="현재 적용 현황"
      >
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-foreground text-sm font-semibold">
            현재 적용 현황
          </h2>
          {appliedSummaryView}
        </div>
      </section>

      {/* 갤러리 */}
      <section className="space-y-3" aria-label="테마 갤러리">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-foreground mr-auto text-sm font-semibold">
            테마 갤러리
            <span className="text-muted-foreground ml-2 text-xs font-normal">
              샘플 {SAMPLE_CSS_THEMES.length}종 · 등록 {themes.length}종
            </span>
          </h2>
          <div className="w-56">
            <Input
              type="search"
              value={galleryQuery}
              onChange={(event) => setGalleryQuery(event.target.value)}
              placeholder="테마 이름 검색"
              aria-label="테마 이름 검색"
            />
          </div>
          <Select
            value={galleryFilter}
            onChange={(event) =>
              setGalleryFilter(event.target.value as GalleryFilter)
            }
            aria-label="테마 종류 필터"
            className="w-32"
          >
            <option value="ALL">전체</option>
            <option value="SAMPLE">샘플</option>
            <option value="UPLOADED">등록 테마</option>
            <option value="APPLIED">적용 중</option>
          </Select>
          <Select
            value={gallerySort}
            onChange={(event) =>
              setGallerySort(event.target.value as GallerySort)
            }
            aria-label="테마 정렬"
            className="w-32"
          >
            <option value="RECENT">최근 수정순</option>
            <option value="NAME">이름순</option>
          </Select>
        </div>

        {loadError == null ? null : (
          <ErrorState
            compact
            title={loadError}
            description="샘플 테마 미리보기와 다운로드는 계속 사용할 수 있습니다."
            onRetry={() => void loadThemes()}
          />
        )}
        {loading ? (
          <LoadingState compact title="테마 목록을 불러오는 중…" />
        ) : null}
        {!loading && galleryItems.length === 0 ? (
          <EmptyState
            compact
            title="조건에 맞는 테마가 없습니다."
            description="검색어와 필터를 바꿔 보세요."
          />
        ) : null}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {galleryItems.map((item) => {
            const isSelected =
              item.kind === 'sample'
                ? selection.kind === 'sample' &&
                  selection.code === item.sample?.code
                : selection.kind === 'theme' && selection.id === item.theme?.id;
            const vars = resolvePreviewVariables(item.cssText, keyDefs);
            const swatches = [
              '--sunset-background',
              '--sunset-ink',
              '--sunset-primary',
              '--sunset-amber',
              '--sunset-card',
            ];
            return (
              <article
                key={
                  item.kind === 'sample'
                    ? `sample-${item.sample?.code}`
                    : `theme-${item.theme?.id}`
                }
                className={`bg-card flex flex-col rounded-lg border p-4 ${
                  isSelected ? 'border-foreground shadow-sm' : 'border-border'
                }`}
              >
                <div
                  className="border-border mb-3 flex h-16 overflow-hidden rounded-md border"
                  aria-hidden
                >
                  {swatches.map((key) => (
                    <span
                      key={key}
                      className="h-full flex-1"
                      // eslint-disable-next-line security/detect-object-injection -- 키는 고정 스와치 목록이다.
                      style={{ background: cssColorValue(vars[key] ?? '') }}
                      title={key}
                    />
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-foreground mr-auto min-w-0 truncate text-sm font-semibold">
                    {item.name}
                  </h3>
                  <Badge
                    variant={item.kind === 'sample' ? 'primary' : 'default'}
                  >
                    {item.kind === 'sample' || item.theme == null
                      ? '샘플'
                      : CSS_THEME_SOURCE_LABEL[item.theme.source]}
                  </Badge>
                  {item.theme == null ? null : (
                    <Badge variant="muted">v{item.theme.versionNo}</Badge>
                  )}
                  {item.applied ? (
                    <Badge variant="success" dot>
                      적용 중
                    </Badge>
                  ) : null}
                </div>
                <p className="text-muted-foreground mt-1 line-clamp-2 min-h-8 text-xs leading-relaxed">
                  {item.description || '설명이 없습니다.'}
                </p>
                {item.theme != null && item.theme.applications.length > 0 ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {item.theme.applications.map((application) => (
                      <span
                        key={`${application.scope}-${application.targetKey ?? ''}`}
                        className="border-border bg-muted text-foreground rounded-full border px-2 py-px text-[11px] font-semibold"
                      >
                        {applicationLabel(application)}
                      </span>
                    ))}
                  </div>
                ) : null}
                <p className="text-muted-foreground mt-2 text-[11px]">
                  {item.theme?.updatedAt
                    ? `수정 ${formatDateTimeDisplay(item.theme.updatedAt)}`
                    : '내장 샘플 — 다운로드해 수정 후 업로드할 수 있습니다.'}
                </p>
                <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
                  <Button
                    type="button"
                    size="sm"
                    variant={isSelected ? 'default' : 'outline'}
                    onClick={() =>
                      setSelection(
                        item.kind === 'sample'
                          ? { kind: 'sample', code: item.sample?.code ?? '' }
                          : { kind: 'theme', id: item.theme?.id ?? 0 },
                      )
                    }
                  >
                    미리보기
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      downloadCssFile(
                        `${item.kind === 'sample' ? item.sample?.code : `css-theme-${item.theme?.id}`}.css`,
                        item.cssText,
                      )
                    }
                  >
                    다운로드
                  </Button>
                  {item.theme == null ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={!canCreate}
                      onClick={() =>
                        item.sample &&
                        openEditor({
                          themeId: null,
                          name: `${item.sample.name} 복사본`,
                          description: item.sample.description,
                          cssText: item.sample.cssText,
                          source: 'SAMPLE',
                        })
                      }
                    >
                      복사해 편집
                    </Button>
                  ) : (
                    <>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={!canUpdate}
                        onClick={() =>
                          item.theme &&
                          openEditor({
                            themeId: item.theme.id,
                            name: item.theme.name,
                            description: item.theme.description ?? '',
                            cssText: item.theme.cssText,
                            source: item.theme.source,
                            versionNo: item.theme.versionNo,
                          })
                        }
                      >
                        편집
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={!canDelete || busyAction != null}
                        onClick={() =>
                          item.theme && void removeTheme(item.theme)
                        }
                      >
                        삭제
                      </Button>
                    </>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* 미리보기 + 편집 동시 보기: 넓은 화면에서는 2열, 미리보기는 sticky */}
      <div className="grid grid-cols-1 items-start gap-4 2xl:grid-cols-2">
        {/* 미리보기 + 적용 범위 */}
        <section
          className="border-border bg-card space-y-3 rounded-lg border p-4 2xl:sticky 2xl:top-4 2xl:max-h-[calc(100dvh-2rem)] 2xl:overflow-y-auto"
          aria-label="미리보기와 적용"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-foreground mr-auto text-sm font-semibold">
              미리보기 · {previewName}
              <span className="text-muted-foreground ml-2 text-xs font-normal">
                {previewSourceLabel}
              </span>
            </h2>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-8 px-3"
              onClick={openLivePreview}
            >
              <Eye className="h-3.5 w-3.5" aria-hidden />
              실제 사이트 미리보기
            </Button>
            <div
              className="border-border grid grid-cols-3 overflow-hidden rounded-md border"
              role="group"
              aria-label="미리보기 기기"
            >
              {PREVIEW_DEVICE_OPTIONS.map((option) => {
                const DeviceIcon = DEVICE_ICON[option.value];
                return (
                  <Button
                    key={option.value}
                    type="button"
                    size="sm"
                    variant={device === option.value ? 'default' : 'ghost'}
                    aria-pressed={device === option.value}
                    className="h-8 w-full min-w-24 rounded-none px-3 shadow-none hover:translate-y-0"
                    onClick={() => setDevice(option.value)}
                  >
                    <DeviceIcon className="h-3.5 w-3.5" aria-hidden />
                    {option.label}
                  </Button>
                );
              })}
            </div>
            <div
              className="border-border grid grid-cols-3 overflow-hidden rounded-md border"
              role="group"
              aria-label="적용 전후 비교"
            >
              {COMPARE_OPTIONS.map((option) => {
                const CompareIcon = option.icon;
                const disabled = option.value !== 'AFTER' && !beforeAvailable;
                return (
                  <Button
                    key={option.value}
                    type="button"
                    size="sm"
                    variant={
                      effectiveCompareMode === option.value
                        ? 'default'
                        : 'ghost'
                    }
                    aria-pressed={effectiveCompareMode === option.value}
                    disabled={disabled}
                    title={
                      disabled ? '적용 범위 대상을 먼저 선택하세요.' : undefined
                    }
                    className="h-8 w-full min-w-24 rounded-none px-3 shadow-none hover:translate-y-0"
                    onClick={() => setCompareMode(option.value)}
                  >
                    <CompareIcon className="h-3.5 w-3.5" aria-hidden />
                    {option.label}
                  </Button>
                );
              })}
            </div>
          </div>

          <p className="text-muted-foreground text-xs" aria-live="polite">
            {beforeCss == null
              ? (beforeNotice ?? '적용 전 기준을 불러오는 중입니다.')
              : `적용 전 기준: ${beforeCss.label}`}
          </p>

          <CssThemePreview
            afterCssText={previewCssText}
            beforeCssText={beforeCss?.cssText ?? ''}
            device={device}
            compareMode={effectiveCompareMode}
          />

          <div className="border-border space-y-3 border-t pt-3">
            <h3 className="text-foreground text-sm font-semibold">적용 범위</h3>
            <div
              className="grid grid-cols-2 gap-2 lg:grid-cols-4 2xl:grid-cols-2"
              role="radiogroup"
              aria-label="적용 범위"
            >
              {SCOPE_OPTIONS.map((option) => {
                const ScopeIcon = SCOPE_ICON[option.value];
                const selected = applyScope === option.value;
                return (
                  <Button
                    key={option.value}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    variant="outline"
                    className={`h-auto flex-col items-start justify-start gap-1 rounded-lg p-3 text-left whitespace-normal shadow-none hover:translate-y-0 ${
                      selected
                        ? 'border-foreground bg-muted ring-foreground ring-1'
                        : ''
                    }`}
                    onClick={() => setApplyScope(option.value)}
                  >
                    <span className="text-foreground flex items-center gap-1.5 text-sm font-semibold">
                      <ScopeIcon className="h-4 w-4 shrink-0" aria-hidden />
                      {option.label}
                    </span>
                    <span className="text-muted-foreground block text-xs leading-relaxed font-normal">
                      {option.hint}
                    </span>
                  </Button>
                );
              })}
            </div>
            {applyScope === 'MENU' ? (
              <div className="max-w-md space-y-1">
                <label
                  className="text-muted-foreground block text-xs font-semibold"
                  htmlFor="css-theme-menu-target"
                >
                  적용할 메뉴
                </label>
                {menuOptionsError == null ? (
                  <Select
                    id="css-theme-menu-target"
                    value={menuTarget}
                    onChange={(event) => setMenuTarget(event.target.value)}
                    aria-label="적용할 메뉴"
                  >
                    <option value="">메뉴를 선택하세요</option>
                    {menuOptions.map((option) => (
                      <option key={option.id} value={String(option.id)}>
                        {option.label}
                      </option>
                    ))}
                  </Select>
                ) : (
                  <div className="space-y-2">
                    <p role="alert" className="text-destructive text-xs">
                      {menuOptionsError}
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => void loadMenuOptions()}
                    >
                      다시 시도
                    </Button>
                  </div>
                )}
              </div>
            ) : null}
            {applyScope === 'POST' ? (
              <div className="max-w-md space-y-1">
                <label
                  className="text-muted-foreground block text-xs font-semibold"
                  htmlFor="css-theme-post-target"
                >
                  게시물 slug
                </label>
                <Input
                  id="css-theme-post-target"
                  value={postTarget}
                  onChange={(event) => setPostTarget(event.target.value)}
                  placeholder="예: menu-guide"
                  aria-label="적용할 게시물 slug"
                />
                {contentTargetError == null ? null : (
                  <p role="alert" className="text-destructive text-xs">
                    {contentTargetError}
                  </p>
                )}
                {contentTargetError == null && contentTarget != null ? (
                  <p className="text-muted-foreground text-xs">
                    대상 게시물: {contentTarget.title} ({contentTarget.slug})
                  </p>
                ) : null}
                {contentTargetError == null &&
                contentTarget == null &&
                postTarget.trim().length > 0 ? (
                  <p className="text-muted-foreground text-xs">
                    slug에 맞는 게시물을 확인하는 중이거나 찾을 수 없습니다.
                  </p>
                ) : null}
              </div>
            ) : null}
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                disabled={
                  !canApplySelected || busyAction != null || editorDirty
                }
                onClick={() => void applySelected()}
              >
                {busyAction === 'apply' ? '적용 중…' : '선택 테마 적용'}
              </Button>
              {applyHint == null ? null : (
                <span className="text-muted-foreground text-xs">
                  {applyHint}
                </span>
              )}
              {canApplySelected ? null : (
                <span className="text-muted-foreground text-xs">
                  적용 권한이 없습니다.
                </span>
              )}
            </div>
          </div>
        </section>

        {/* 업로드·편집 */}
        <section
          ref={editorRef}
          className="border-border bg-card scroll-mt-4 space-y-3 rounded-lg border p-4"
          aria-label="테마 업로드와 편집"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-foreground mr-auto text-sm font-semibold">
              {editorThemeId == null ? '테마 업로드 · 직접 편집' : '테마 편집'}
              <span className="text-muted-foreground ml-2 text-xs font-normal">
                {/* eslint-disable-next-line security/detect-object-injection -- 출처는 고정 유니온 타입이다. */}
                {CSS_THEME_SOURCE_LABEL[editorSource]}
                {editorVersion == null ? '' : ` · v${editorVersion} 기준`}
                {editorDirty ? ' · 저장 전 변경 있음' : ''}
              </span>
            </h2>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setGuideOpen(true)}
            >
              작성 가이드 보기
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void copyKeyList()}
            >
              키 목록 복사
            </Button>
          </div>

          <div
            className={`rounded-lg border border-dashed p-5 text-center transition-colors ${
              dragOver
                ? 'border-foreground bg-muted ring-foreground ring-1'
                : 'border-border bg-muted/40'
            }`}
            onDragOver={(event) => {
              event.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <p className="text-foreground text-sm font-semibold">
              CSS 파일을 여기에 끌어다 놓으세요
            </p>
            <p className="text-muted-foreground mt-1 text-xs">
              .css 파일, 최대 512KB. 샘플을 내려받아 수정한 파일을 그대로 올리면
              됩니다.
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canCreate && editorThemeId == null}
                onClick={() => fileInputRef.current?.click()}
              >
                파일 선택해 업로드
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!canCreate && editorThemeId == null}
                onClick={() => void pasteFromClipboard()}
              >
                클립보드에서 붙여넣기
              </Button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".css,text/css"
              className="hidden"
              aria-label="CSS 파일 선택"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void readCssFile(file);
                event.target.value = '';
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <label className="block space-y-1">
              <span className="text-muted-foreground text-xs font-semibold">
                테마 이름 *
              </span>
              <Input
                value={editorName}
                onChange={(event) => setEditorName(event.target.value)}
                placeholder="예: 2026 봄 캠페인"
                maxLength={100}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-muted-foreground text-xs font-semibold">
                설명
              </span>
              <Input
                value={editorDescription}
                onChange={(event) => setEditorDescription(event.target.value)}
                placeholder="테마 용도를 적어 두세요"
                maxLength={300}
              />
            </label>
          </div>

          <label className="block space-y-1">
            <span className="text-muted-foreground flex flex-wrap items-center gap-2 text-xs font-semibold">
              CSS 내용 *
              <span className="font-normal">
                허용 키 {editorKnownCount}개 사용 중
                {editorCss.length > 0
                  ? ` · ${new Blob([editorCss]).size}바이트`
                  : ''}
              </span>
            </span>
            <textarea
              value={editorCss}
              onChange={(event) => {
                setEditorCss(event.target.value);
                if (editorThemeId == null && editorSource === 'UPLOAD')
                  setEditorSource('MANUAL');
              }}
              onPaste={() => {
                if (editorThemeId == null) setEditorSource('MANUAL');
              }}
              placeholder={
                ':root {\n  --sunset-amber: 32 92% 50%;\n}\n\n.sunset-block-card {\n  border-radius: var(--sunset-radius);\n}'
              }
              spellCheck={false}
              className="border-input bg-card text-foreground placeholder:text-muted-foreground h-64 w-full rounded-md border p-3 font-mono text-xs leading-relaxed"
              aria-label="CSS 내용 직접 편집"
            />
          </label>

          {editorUnknownKeys.length > 0 || editorUnknownSelectors.length > 0 ? (
            <div
              role="alert"
              className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200"
            >
              <p className="font-semibold">
                알 수 없는 키가 있습니다. 공개 화면 요소와 맞지 않을 수
                있습니다.
              </p>
              {editorUnknownKeys.length > 0 ? (
                <p className="mt-1">
                  변수:{' '}
                  {editorUnknownKeys.map((key) => (
                    <code key={key} className="mr-1.5 font-mono">
                      {key}
                    </code>
                  ))}
                </p>
              ) : null}
              {editorUnknownSelectors.length > 0 ? (
                <p className="mt-1">
                  선택자:{' '}
                  {editorUnknownSelectors.map((key) => (
                    <code key={key} className="mr-1.5 font-mono">
                      {key}
                    </code>
                  ))}
                </p>
              ) : null}
              <p className="mt-1">작성 가이드에서 허용 키 목록을 확인하세요.</p>
            </div>
          ) : null}

          <div className="flex flex-wrap justify-end gap-2">
            {editorDirty || editorThemeId != null ? (
              <Button type="button" variant="outline" onClick={resetEditor}>
                편집 취소
              </Button>
            ) : null}
            <Button
              type="button"
              disabled={
                busyAction != null ||
                (editorThemeId == null ? !canCreate : !canUpdate)
              }
              onClick={() => void saveEditor()}
            >
              {saveButtonLabel}
            </Button>
          </div>
        </section>
      </div>

      {/* 버전 이력 + 키 목록 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <section
          className="border-border bg-card space-y-3 rounded-lg border p-4"
          aria-label="버전 이력"
        >
          <h2 className="text-foreground text-sm font-semibold">
            버전 이력{selectedTheme == null ? '' : ` · ${selectedTheme.name}`}
          </h2>
          {versionsView}
        </section>

        <section
          className="border-border bg-card space-y-3 rounded-lg border p-4"
          aria-label="허용 키 목록"
        >
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-foreground mr-auto text-sm font-semibold">
              허용 키 목록
              <span className="text-muted-foreground ml-2 text-xs font-normal">
                {keyDefs.length}개
              </span>
            </h2>
            <div className="w-44">
              <Input
                type="search"
                value={keyQuery}
                onChange={(event) => setKeyQuery(event.target.value)}
                placeholder="키 검색"
                aria-label="허용 키 검색"
              />
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void copyKeyList()}
            >
              키 목록 복사
            </Button>
          </div>
          <p className="text-muted-foreground text-xs leading-relaxed">
            블록·영역·화면 선택자 키는{' '}
            <Button
              type="button"
              variant="link"
              size="sm"
              icon={null}
              className="h-auto min-w-0 px-0 text-xs"
              onClick={() => setGuideOpen(true)}
            >
              작성 가이드
            </Button>
            에서 확인할 수 있습니다.
          </p>
          <div className="border-border max-h-96 overflow-y-auto rounded-lg border">
            {filteredKeyDefs.map((def) => (
              <div
                key={def.key}
                className="border-border flex items-center gap-3 border-b px-3 py-2 last:border-b-0"
              >
                <span
                  aria-hidden
                  className="border-border h-5 w-5 shrink-0 rounded border"
                  style={{ background: cssColorValue(def.defaultValue) }}
                />
                <code className="text-foreground w-48 shrink-0 truncate font-mono text-xs font-semibold">
                  {def.key}
                </code>
                <span className="text-muted-foreground min-w-0 flex-1 truncate text-xs">
                  {def.group} · {def.label}
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="shrink-0"
                  onClick={() =>
                    void copyText(def.key).then((ok) =>
                      pushToast(
                        ok
                          ? { title: `${def.key} 키를 복사했습니다.` }
                          : {
                              title: '복사에 실패했습니다.',
                              variant: 'warning',
                            },
                      ),
                    )
                  }
                  aria-label={`${def.key} 키 복사`}
                >
                  복사
                </Button>
              </div>
            ))}
            {filteredKeyDefs.length === 0 ? (
              <p className="text-muted-foreground px-3 py-4 text-center text-xs">
                검색 조건에 맞는 키가 없습니다.
              </p>
            ) : null}
          </div>
        </section>
      </div>

      <CssThemeLivePreviewModal
        target={livePreview}
        menus={menuOptions}
        onClose={() => setLivePreview(null)}
      />
      <CssThemeGuideModal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        keyDefs={keyDefs}
      />
    </div>
  );
}
