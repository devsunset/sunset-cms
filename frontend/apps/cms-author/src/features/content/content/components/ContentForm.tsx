'use client';

import {
  type MutableRefObject,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useFieldArray, useForm } from 'react-hook-form';

import { ContentFormPropertiesModalBody } from '@/features/content/content/components/ContentFormPropertiesModalBody';
import { useSiteNodeTree } from '@/features/content/content/hooks/useSiteNode';
import { isValidSlugSegment } from '@/features/content/content/lib/model/ContentsPageShared';
import { getDefaultMetadataFormValues } from '@/features/content/content/services/content-form';
import { type ContentFormValues, contentSchema } from '@/features/content/types/types/content';
import { ModalShell } from '@/shared/components/ModalShell';
import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconEye, IconPlus, IconSave, IconTrash, IconX } from '@/shared/components/UiIcons';

import { zodResolver } from '@hookform/resolvers/zod';
import type { AnyContentBlock as ContentBlock } from '@sunset/cms-blocks';
import {
  Button,
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
  cn,
} from '@sunset/ui';

interface ContentFormProps {
  /** 편집 화면에서만 제공: 콘텐츠 ID (분류 매핑 등) */
  readonly contentId?: number | null;
  readonly defaultValues?: Partial<ContentFormValues>;
  readonly onSubmit: (values: ContentFormValues, blocks: ContentBlock[]) => void;
  readonly submitLabel?: string;
  readonly loading?: boolean;
  readonly onDelete?: () => void;
  readonly deleteDisabled?: boolean;
  readonly deleteDisabledReason?: string;
  /** 편집 화면 등: 카테고리(사이트 노드) 변경을 금지할 때 사용 */
  readonly lockSiteNodeSelection?: boolean;
  /** 편집 화면: 워크플로(상태·결재 등) — 속성과 미리보기 사이에 표시 */
  readonly workflowToolbar?: ReactNode;
  /** 레이아웃 헤더로 툴바를 옮길 때: 속성/미리보기 트리거 연결 */
  readonly layoutHeaderToolbarRef?: MutableRefObject<{
    openProperties: () => void;
    openPreview: () => void;
  } | null>;
  /** CMS Studio 캔버스 */
  readonly editorReplacement: ReactNode;
  readonly getSubmitBlocks: () => ContentBlock[];
  readonly getPreviewBlocks: () => ContentBlock[];
  /** 카드 하단(휴지통 이동/저장) 대신 캔버스 등 내부에 버튼을 둘 때 */
  readonly hideReplacementFooter?: boolean;
  /** 로컬 초안 저장용: 현재 폼 값을 읽는 함수를 ref에 연결 */
  readonly draftValuesRef?: MutableRefObject<(() => ContentFormValues) | null>;
  /** 폼 필드 변경 시(디바운스된 로컬 초안 저장 트리거) */
  readonly onDraftFieldsChange?: () => void;
  /**
   * 미리보기 팝업용 localStorage 키. 미설정 시 `content-preview-draft:new`(신규 작성과 동일·단일 슬롯).
   * 기존에는 `Date.now()`로 매번 새 키가 생겨 저장소가 쌓였음 → 편집 화면에서는 콘텐츠 ID 기준으로 전달.
   */
  readonly previewDraftStorageKey?: string;
}

function SettingsIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-5 w-5"
      aria-hidden="true"
    >
      <path d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.6 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9c.36 0 .71.05 1.04.15H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

type ModalProps = Readonly<{
  open: boolean;
  title: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}>;

function Modal({ open, title, onClose, children, maxWidthClass = 'max-w-4xl' }: ModalProps) {
  if (!open) {
    return null;
  }

  return (
    <ModalShell open={open} ariaLabelledBy="content-form-modal-title" onClose={onClose} innerClassName={`w-full ${maxWidthClass}`}>
      <div className="max-h-[min(92dvh,56rem)] min-w-0 overflow-y-auto overscroll-contain scroll-pb-8 rounded-lg border border-border bg-background p-4 pb-8 shadow-lg sm:p-6 sm:pb-8">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h2 id="content-form-modal-title" className="text-base font-semibold text-foreground">
              {title}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">기본 속성과 SEO/GEO 설정을 한 곳에서 관리합니다.</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={onClose}>
            <IconX className="mr-1" />
            닫기
          </Button>
        </div>
        {children}
      </div>
    </ModalShell>
  );
}

const FAQ_EMPTY = { question: '', answer: '' } as const;

function buildComputedDefaults(defaultValues: Partial<ContentFormValues> | undefined): ContentFormValues {
  const metaDefaults = getDefaultMetadataFormValues();
  const merged = {
    title: '',
    slug: '',
    siteNodeId: undefined,
    ...metaDefaults,
    ...defaultValues,
  } as ContentFormValues;

  if (!merged.geoFaqItems || merged.geoFaqItems.length === 0) {
    merged.geoFaqItems = [{ ...FAQ_EMPTY }];
  }
  if (!merged.i18nAlternateItems || merged.i18nAlternateItems.length === 0) {
    merged.i18nAlternateItems = [{ hreflang: 'ko', href: '' }];
  }
  return merged;
}

function buildSlugPreview(selectedSiteNodePath: string, slugTrimmed: string): string {
  const segment = slugTrimmed;
  const parent = selectedSiteNodePath.startsWith('/') ? selectedSiteNodePath.slice(1) : selectedSiteNodePath;
  const normalizedParent = parent.trim();
  if (!segment) {
    return normalizedParent ? `/${normalizedParent}/` : '/';
  }
  if (!normalizedParent) {
    return `/${segment}`;
  }
  return `/${normalizedParent}/${segment}`;
}

function getSelectedSiteNodePath({
  siteNodes,
  siteNodeId,
}: Readonly<{
  siteNodes: readonly { id: number; path?: string | null }[];
  siteNodeId: number | undefined | null;
}>): string {
  if (siteNodeId == null) {
    return '';
  }
  const found = siteNodes.find((n) => n.id === siteNodeId);
  return (found?.path ?? '').trim();
}

type OpenPreviewToast = (args: Readonly<{ title: string; description?: string; variant?: string }>) => void;

/** 미리보기 초안: 콘텐츠당(또는 신규 1슬롯) 덮어쓰기 — 키 접두사는 preview/editor 페이지와 동일해야 함 */
export const CONTENT_PREVIEW_DRAFT_KEY_PREFIX = 'content-preview-draft:' as const;
export const CONTENT_PREVIEW_DRAFT_KEY_NEW = `${CONTENT_PREVIEW_DRAFT_KEY_PREFIX}new` as const;

function openPreviewPopupImpl({
  draftKey,
  previewTitle,
  blocksForPreview,
  toast,
}: Readonly<{
  draftKey: string;
  previewTitle: string;
  blocksForPreview: ContentBlock[];
  toast: OpenPreviewToast;
}>): void {
  try {
    localStorage.setItem(
      draftKey,
      JSON.stringify({
        title: previewTitle,
        blocks: blocksForPreview,
        updatedAt: new Date().toISOString(),
      }),
    );
  } catch {
    toast({
      title: '미리보기를 열 수 없습니다',
      description: '브라우저 저장소 접근에 실패했습니다.',
      variant: 'warning',
    });
    return;
  }

  const popupWindowName = `rpPreview_${draftKey.replaceAll(/\W/g, '_')}`;

  const popup = window.open(
    `/admin/content/contents/preview/editor?draftKey=${encodeURIComponent(draftKey)}`,
    popupWindowName,
    'popup=yes,width=1360,height=900,menubar=no,toolbar=no,location=no,status=no,scrollbars=yes,resizable=yes',
  );

  if (popup == null) {
    toast({
      title: '팝업이 차단되었습니다',
      description: '브라우저에서 이 사이트의 팝업을 허용해 주세요.',
      variant: 'warning',
    });
    return;
  }

  popup.focus();
}

type ContentFormCardToolbarProps = Readonly<{
  hidden: boolean;
  isEditExistingContent: boolean;
  newContentCardTitle: string;
  contentTitleLine: string;
  workflowToolbar?: ReactNode;
  onOpenProperties: () => void;
  onOpenPreview: () => void;
}>;

function ContentFormCardToolbar({
  hidden,
  isEditExistingContent,
  newContentCardTitle,
  contentTitleLine,
  workflowToolbar,
  onOpenProperties,
  onOpenPreview,
}: ContentFormCardToolbarProps) {
  if (hidden) {
    return null;
  }
  const headerClassName =
    'flex flex-col gap-3 pb-3 sm:flex-row sm:items-center sm:justify-between';
  const actionsClassName =
    'flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto sm:max-w-[min(100%,42rem)]';

  return (
    <CardHeader className={headerClassName}>
      <div className="min-w-0">
        <CardTitle className="truncate" title={contentTitleLine}>
          {isEditExistingContent ? contentTitleLine : newContentCardTitle}
        </CardTitle>
        {isEditExistingContent ? null : (
          <p className="mt-1 text-[13px] text-muted-foreground [word-break:keep-all]">{contentTitleLine}</p>
        )}
      </div>
      <div className={actionsClassName}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0"
          onClick={onOpenProperties}
          aria-label="페이지 속성 및 메타정보"
        >
          <SettingsIcon />
          <span className="ml-2">속성</span>
        </Button>
        {workflowToolbar ? (
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-2">{workflowToolbar}</div>
        ) : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 shrink-0"
          data-testid="content-form-preview"
          onClick={onOpenPreview}
        >
          <IconEye className="mr-1" />
          미리보기
        </Button>
      </div>
    </CardHeader>
  );
}

type ContentFormEditorReplacementBodyProps = Readonly<{
  editorReplacement: ReactNode;
  hideReplacementFooter: boolean;
  replacementContentClassName: string;
  replacementFooterClassName: string;
  onDelete?: () => void;
  loading: boolean;
  deleteDisabled: boolean;
  deleteDisabledReason?: string;
  submitLabel: string;
}>;

function ContentFormEditorReplacementBody({
  editorReplacement,
  hideReplacementFooter,
  replacementContentClassName,
  replacementFooterClassName,
  onDelete,
  loading,
  deleteDisabled,
  deleteDisabledReason,
  submitLabel,
}: ContentFormEditorReplacementBodyProps) {
  return (
    <>
      <CardContent
        className={cn(
          replacementContentClassName,
          'flex flex-col',
          hideReplacementFooter ? 'min-h-0 flex-1 overflow-auto' : 'min-h-[28rem]',
        )}
      >
        {editorReplacement}
      </CardContent>
      {hideReplacementFooter ? null : (
        <CardFooter className={replacementFooterClassName}>
          {onDelete ? (
            <Button
              type="button"
              variant="destructive"
              disabled={loading || deleteDisabled}
              title={deleteDisabledReason}
              onClick={onDelete}
            >
              <IconTrash className="mr-1" />
              휴지통으로 이동
            </Button>
          ) : null}
          <Button type="submit" disabled={loading} data-testid="content-form-submit">
            {loading ? (
              '처리 중...'
            ) : (
              <>
                {submitLabel.includes('작성') || submitLabel.includes('등록') ? (
                  <IconPlus className="mr-1" />
                ) : (
                  <IconSave className="mr-1" />
                )}
                {submitLabel}
              </>
            )}
          </Button>
        </CardFooter>
      )}
    </>
  );
}

export function ContentForm({
  contentId,
  defaultValues,
  onSubmit,
  submitLabel = '저장',
  loading = false,
  onDelete,
  deleteDisabled = false,
  deleteDisabledReason,
  lockSiteNodeSelection = false,
  workflowToolbar,
  layoutHeaderToolbarRef,
  editorReplacement,
  getSubmitBlocks,
  getPreviewBlocks,
  hideReplacementFooter = false,
  draftValuesRef,
  onDraftFieldsChange,
  previewDraftStorageKey,
}: ContentFormProps) {
  const { push: toast } = useToast();
  const [propertiesOpen, setPropertiesOpen] = useState(false);
  const [propertiesAccordion, setPropertiesAccordion] = useState<{
    base: boolean;
    meta: boolean;
    seo: boolean;
    social: boolean;
    i18n: boolean;
    geo: boolean;
    discovery: boolean;
  }>({
    base: true,
    meta: false,
    seo: false,
    social: false,
    i18n: false,
    geo: false,
    discovery: false,
  });
  const { data: siteNodeData } = useSiteNodeTree();

  const computedDefaults = useMemo(() => buildComputedDefaults(defaultValues), [defaultValues]);

  const {
    register,
    control,
    handleSubmit,
    watch,
    getValues,
    formState: { errors },
  } = useForm<ContentFormValues>({
    resolver: zodResolver(contentSchema),
    defaultValues: computedDefaults,
    shouldUnregister: false,
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'geoFaqItems',
  });

  const {
    fields: i18nAlternateFields,
    append: i18nAlternateAppend,
    remove: i18nAlternateRemove,
  } = useFieldArray({
    control,
    name: 'i18nAlternateItems',
  });

  useLayoutEffect(() => {
    if (draftValuesRef == null) {
      return;
    }
    draftValuesRef.current = () => getValues();
    return () => {
      draftValuesRef.current = null;
    };
  }, [draftValuesRef, getValues]);

  useEffect(() => {
    if (onDraftFieldsChange == null) {
      return;
    }
    const subscription = watch(() => {
      onDraftFieldsChange();
    });
    return () => subscription.unsubscribe();
  }, [watch, onDraftFieldsChange]);

  const titleWatch = watch('title');
  const siteNodeIdWatch = watch('siteNodeId');
  const slugWatch = watch('slug');
  const siteNodes = useMemo(() => (siteNodeData?.success ? siteNodeData.data ?? [] : []), [siteNodeData]);

  const slugTrimmed = (slugWatch ?? '').trim();
  const slugInvalid = slugTrimmed.length > 0 && !isValidSlugSegment(slugTrimmed);

  const selectedSiteNodePath = useMemo(() => {
    return getSelectedSiteNodePath({
      siteNodes,
      siteNodeId: siteNodeIdWatch,
    });
  }, [siteNodeIdWatch, siteNodes]);

  const slugPreview = useMemo(() => {
    return buildSlugPreview(selectedSiteNodePath, slugTrimmed);
  }, [selectedSiteNodePath, slugTrimmed]);

  /** 기존 콘텐츠 편집(사이트 노드 잠금) 시 카드에는 제목/부제 없이 툴바만 표시 */
  const isEditExistingContent = lockSiteNodeSelection;
  const hasInitialTitle = Boolean(defaultValues?.title && defaultValues.title.length > 0);
  const newContentCardTitle = hasInitialTitle ? '콘텐츠 제작' : '콘텐츠 작성';
  const contentTitleLine = titleWatch?.trim()
    ? titleWatch
    : '제목 미설정 — 속성에서 입력하세요';

  const submitHandler = handleSubmit(
    (values) => {
      // B안: 콘텐츠 slug는 단일 segment로 저장하고, 공개 경로 해석은 사이트 노드(path)로 처리한다.
      const segment = (values.slug ?? '').trim();
      const blocksForSubmit = getSubmitBlocks();
      onSubmit({ ...values, slug: segment }, blocksForSubmit);
    },
    () => {
      // 필수값 오류가 모달 내부 필드에 있는 경우, 무반응처럼 보이지 않도록 즉시 안내한다.
      setPropertiesOpen(true);
      toast({
        title: '입력값을 확인해주세요',
        description: '필수 항목 또는 형식 오류가 있습니다. 속성 창에서 오류 메시지를 확인하세요.',
        variant: 'warning',
      });
    },
  );
  const openPreviewPopup = useCallback(() => {
    const draftKey = previewDraftStorageKey ?? CONTENT_PREVIEW_DRAFT_KEY_NEW;
    const previewTitle = titleWatch?.trim() || '제목 없음';
    const blocksForPreview = getPreviewBlocks();
    openPreviewPopupImpl({
      draftKey,
      previewTitle,
      blocksForPreview,
      toast: toast as OpenPreviewToast,
    });
  }, [getPreviewBlocks, previewDraftStorageKey, titleWatch, toast]);

  /**
   * 헤더 툴바(레이아웃 상단)는 ContentForm 바깥에서 `layoutHeaderToolbarRef`로 미리보기/속성을 연다.
   * useLayoutEffect만 쓰면 부모·자식 커밋 순서 때문에 ref가 비는 순간이 생길 수 있어,
   * 매 렌더 직후 동기적으로 ref를 채운다(래퍼는 최신 `headerToolbarActionsRef`로 위임).
   */
  const headerToolbarActionsRef = useRef<{
    openProperties: () => void;
    openPreview: () => void;
  }>({
    openProperties: () => {},
    openPreview: () => {},
  });
  headerToolbarActionsRef.current.openProperties = () => {
    setPropertiesOpen(true);
  };
  headerToolbarActionsRef.current.openPreview = openPreviewPopup;

  if (layoutHeaderToolbarRef != null) {
    layoutHeaderToolbarRef.current = {
      openProperties: () => headerToolbarActionsRef.current.openProperties(),
      openPreview: () => headerToolbarActionsRef.current.openPreview(),
    };
  }

  useLayoutEffect(() => {
    return () => {
      if (layoutHeaderToolbarRef != null) {
        layoutHeaderToolbarRef.current = null;
      }
    };
  }, [layoutHeaderToolbarRef]);

  /** 편집 + 레이아웃 헤더 툴바: 카드 상단 버튼 줄 생략 */
  const hideEditCardToolbarRow = isEditExistingContent && layoutHeaderToolbarRef != null;
  const replacementContentClassName = hideEditCardToolbarRow
    ? 'min-w-0 space-y-4 px-0 pt-0 pb-4'
    : 'min-w-0 space-y-4';
  const replacementFooterClassName = hideEditCardToolbarRow
    ? 'flex flex-wrap items-center justify-end gap-3 border-t border-border/80 bg-muted/50 pt-3'
    : 'flex flex-wrap items-center justify-end gap-3 border-t border-border/80 bg-muted/50 pt-4';

  return (
    <Card
      className={cn(
        'w-full min-w-0',
        hideReplacementFooter &&
          'flex min-h-0 flex-1 flex-col border-0 bg-transparent',
      )}
    >
      <form
        data-content-form
        className={hideReplacementFooter ? 'flex min-h-0 flex-1 flex-col' : undefined}
        onSubmit={submitHandler}
      >
        <ContentFormCardToolbar
          hidden={hideEditCardToolbarRow}
          isEditExistingContent={isEditExistingContent}
          newContentCardTitle={newContentCardTitle}
          contentTitleLine={contentTitleLine}
          workflowToolbar={workflowToolbar}
          onOpenProperties={() => setPropertiesOpen(true)}
          onOpenPreview={openPreviewPopup}
        />
        <ContentFormEditorReplacementBody
          editorReplacement={editorReplacement}
          hideReplacementFooter={hideReplacementFooter}
          replacementContentClassName={replacementContentClassName}
          replacementFooterClassName={replacementFooterClassName}
          onDelete={onDelete}
          loading={loading}
          deleteDisabled={deleteDisabled}
          deleteDisabledReason={deleteDisabledReason}
          submitLabel={submitLabel}
        />
      </form>

      <Modal
        open={propertiesOpen}
        onClose={() => setPropertiesOpen(false)}
        title={
          <span className="inline-flex min-w-0 flex-wrap items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <SettingsIcon />
            </span>
            <span className="truncate">페이지 속성</span>
            <span className="inline-flex items-center rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground border border-border">
              메타 · SEO · SNS · GEO
            </span>
          </span>
        }
        maxWidthClass="max-w-5xl"
      >
          <ContentFormPropertiesModalBody
            contentId={contentId}
          propertiesAccordion={propertiesAccordion}
          setPropertiesAccordion={setPropertiesAccordion}
          register={register}
          control={control}
          errors={errors}
          fields={fields}
          append={append}
          remove={remove}
          i18nAlternateFields={i18nAlternateFields}
          i18nAlternateAppend={i18nAlternateAppend}
          i18nAlternateRemove={i18nAlternateRemove}
          slugInvalid={slugInvalid}
          slugPreview={slugPreview}
          siteNodes={siteNodes}
          lockSiteNodeSelection={lockSiteNodeSelection}
        />
      </Modal>
    </Card>
  );
}
