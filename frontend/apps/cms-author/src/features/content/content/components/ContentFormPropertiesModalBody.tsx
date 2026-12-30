'use client';

import { type Dispatch, type ReactNode, type SetStateAction, useEffect, useState } from 'react';
import { type Control, Controller, type FieldErrors, useController,type UseFieldArrayReturn, type UseFormRegister } from 'react-hook-form';

import { normalizeSlugSegmentInput } from '@/features/content/content/lib/model/ContentsPageShared';
import { ContentTaxonomyMappingSection } from '@/features/content/taxonomy/components/ContentTaxonomyMappingSection';
import { fetchTaxonomyGroups, fetchTaxonomySearch } from '@/features/content/taxonomy/services/content-taxonomies';
import { type ContentFormValues } from '@/features/content/types/types/content';
import type { SiteNode } from '@/features/content/types/types/site-node';
import { fetchAuthors } from '@/features/site/authors/services/authors';
import type { AuthorItem } from '@/features/site/authors/types';
import { fetchTags } from '@/features/site/tags/services/tags';
import { FieldLabel } from '@/shared/components/FieldLabel';
import { IconPlus, IconTrash } from '@/shared/components/UiIcons';

import { Button, Input, Select } from '@sunset/ui';

const FAQ_EMPTY = { question: '', answer: '' } as const;

/** LLM·GEO 힌트 select — 저장 값은 영문 키 유지, 라벨은 한글 */
const GEO_HINT_SELECT_CLASS =
  'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-slate-900 shadow-sm';

const GEO_SEARCH_INTENT_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'informational', label: '정보 탐색 (informational)' },
  { value: 'navigational', label: '목적지·브랜드 탐색 (navigational)' },
  { value: 'commercial', label: '구매 전 비교·검토 (commercial)' },
  { value: 'transactional', label: '구매·가입 등 전환 (transactional)' },
];

const GEO_AUDIENCE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'general', label: '일반 (general)' },
  { value: 'beginner', label: '입문 (beginner)' },
  { value: 'intermediate', label: '중급 독자 (intermediate)' },
  { value: 'advanced', label: '중상급 (advanced)' },
  { value: 'expert', label: '전문가 (expert)' },
  { value: 'developer', label: '개발자 (developer)' },
  { value: 'business', label: '기업·실무 (business)' },
];

const GEO_EXPERTISE_LEVEL_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'beginner', label: '입문 (beginner)' },
  { value: 'intermediate', label: '중급 (intermediate)' },
  { value: 'expert', label: '전문 (expert)' },
];

const GEO_CONTENT_FRESHNESS_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'evergreen', label: '상시 유효 · 에버그린 (evergreen)' },
  { value: 'time_sensitive', label: '시의성 있음 (time_sensitive)' },
  { value: 'news', label: '뉴스·속보 (news)' },
  { value: 'historical', label: '참고·과거 자료 (historical)' },
];

function GeoHintSelect({
  id,
  label,
  name,
  options,
  control,
}: Readonly<{
  id: string;
  label: string;
  name: 'geoSearchIntent' | 'geoAudience' | 'geoExpertiseLevel' | 'geoContentFreshness';
  options: readonly { value: string; label: string }[];
  control: Control<ContentFormValues>;
}>) {
  return (
    <Controller
      name={name}
      control={control}
      render={({ field }) => {
        const v = typeof field.value === 'string' ? field.value : '';
        const inList = options.some((o) => o.value === v);
        return (
          <div className="space-y-2">
            <FieldLabel htmlFor={id} className="text-xs">
              {label}
            </FieldLabel>
            <Select
              id={id}
              className={GEO_HINT_SELECT_CLASS}
              value={v}
              onChange={(e) => {
                field.onChange(e.target.value);
              }}
              onBlur={field.onBlur}
            >
              <option value="">선택 안 함</option>
              {!inList && v.length > 0 ? (
                <option value={v}>{`(기존 값) ${v}`}</option>
              ) : null}
              {options.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </Select>
          </div>
        );
      }}
    />
  );
}

/**
 * 작성자 프로필 선택 — 작성자 관리(cms_author_profile)의 사용 중 프로필을 고른다.
 * ID로 구분해 동명이인을 가르고, 표시 이름·조직·직책·소개·사진 스냅샷을 함께 저장한다.
 * 목록 조회에 실패해도 기존 값은 그대로 유지·표시한다.
 */
function AuthorProfileSelectField({
  control,
}: Readonly<{ control: Control<ContentFormValues> }>) {
  const [authors, setAuthors] = useState<readonly AuthorItem[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>(
    'loading',
  );
  const idField = useController({ name: 'pageAuthorId', control }).field;
  const nameField = useController({ name: 'pageAuthorName', control }).field;
  const orgField = useController({
    name: 'pageAuthorOrganization',
    control,
  }).field;
  const posField = useController({
    name: 'pageAuthorPositionName',
    control,
  }).field;
  const bioField = useController({ name: 'pageAuthorBio', control }).field;
  const imgField = useController({
    name: 'pageAuthorImageUrl',
    control,
  }).field;

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetchAuthors({ active: 'true' });
        if (cancelled) return;
        if (res.success && res.data != null) {
          setAuthors(res.data.filter((a) => a.displayName.trim().length > 0));
          setLoadState('ready');
        } else {
          setLoadState('error');
        }
      } catch {
        if (!cancelled) setLoadState('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const name = typeof nameField.value === 'string' ? nameField.value : '';
  const idValue = typeof idField.value === 'string' ? idField.value : '';
  // ID가 없는 기존 데이터는 이름이 유일하게 일치할 때 그 프로필로 표시한다.
  const nameMatches = authors.filter((a) => a.displayName === name);
  const selectedId =
    idValue || (nameMatches.length === 1 ? String(nameMatches[0].id) : '');
  const inList = authors.some((a) => String(a.id) === selectedId);
  let hint =
    '공개 페이지 바이라인(조직·직책 포함)과 구조화 데이터(JSON-LD) 작성자로 표시됩니다.';
  if (loadState === 'error') {
    hint = '작성자 목록을 불러오지 못했습니다. 기존 값은 그대로 유지됩니다.';
  } else if (loadState === 'ready' && authors.length === 0) {
    hint =
      '등록된 작성자 프로필이 없습니다. 작성자 관리 메뉴에서 먼저 등록하세요.';
  }
  return (
    <div className="space-y-2">
      <FieldLabel
        htmlFor="pageAuthorId"
        className="text-xs font-semibold text-slate-700"
      >
        작성자
      </FieldLabel>
      <Select
        id="pageAuthorId"
        className={GEO_HINT_SELECT_CLASS}
        value={selectedId}
        disabled={loadState === 'loading'}
        onChange={(e) => {
          const next = authors.find((a) => String(a.id) === e.target.value);
          idField.onChange(next ? String(next.id) : '');
          nameField.onChange(next?.displayName ?? '');
          orgField.onChange(next?.organization ?? '');
          posField.onChange(next?.positionName ?? '');
          bioField.onChange(next?.bio ?? '');
          imgField.onChange(next?.profileImageUrl ?? '');
        }}
        onBlur={idField.onBlur}
      >
        <option value="">
          {loadState === 'loading' ? '작성자 목록 불러오는 중…' : '선택 안 함'}
        </option>
        {!inList && name.length > 0 ? (
          <option value={selectedId}>{`(기존 값) ${name}`}</option>
        ) : null}
        {authors.map((a) => {
          const detail = [a.organization, a.positionName]
            .map((x) => (typeof x === 'string' ? x.trim() : ''))
            .filter((x) => x.length > 0)
            .join(' · ');
          return (
            <option key={a.id} value={a.id}>
              {detail.length > 0
                ? `${a.displayName} (${detail})`
                : a.displayName}
            </option>
          );
        })}
      </Select>
      <p className="text-xs text-slate-500">{hint}</p>
    </div>
  );
}

/** 카테고리 라벨: 콘텐츠 분류(분류 체계) 이름을 제안한다. 자유 입력도 유지한다. */
function CategoryLabelField({ register }: Readonly<{ register: UseFormRegister<ContentFormValues> }>) {
  const [options, setOptions] = useState<readonly string[]>([]);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const groups = await fetchTaxonomyGroups({ enabled: true });
        const rows = await Promise.all(
          groups.map((g) => fetchTaxonomySearch({ groupId: g.id, q: '', includeDisabled: false }).catch(() => [])),
        );
        if (cancelled) return;
        const names = rows.flat().map((r) => r.name.trim()).filter(Boolean);
        setOptions([...new Set(names)]);
      } catch {
        // 제안 목록 실패 시에도 자유 입력은 그대로 동작한다.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return (
    <div className="space-y-2">
      <FieldLabel htmlFor="pageMetaCategory" className="text-xs font-semibold text-slate-700">
        카테고리 라벨
      </FieldLabel>
      <Input id="pageMetaCategory" list="page-meta-category-options" {...register('pageMetaCategory')} />
      <datalist id="page-meta-category-options">
        {options.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <p className="text-xs text-slate-500">
        콘텐츠 분류에 등록된 이름을 제안합니다. 분류 매핑 자체는 위 「콘텐츠 분류」에서 지정하세요.
      </p>
    </div>
  );
}

/** 태그: 태그 관리에 등록된 활성 태그를 제안한다. 공개 표시는 최대 6개. */
function TagsField({ register }: Readonly<{ register: UseFormRegister<ContentFormValues> }>) {
  const [options, setOptions] = useState<readonly string[]>([]);
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetchTags();
        if (cancelled || !res.success || res.data == null) return;
        const labels = res.data
          .filter((t) => t.active && !t.excluded)
          .map((t) => (t.displayLabel || t.keyword).trim())
          .filter(Boolean);
        setOptions([...new Set(labels)]);
      } catch {
        // 제안 목록 실패 시에도 자유 입력은 그대로 동작한다.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);
  return (
    <div className="space-y-2">
      <FieldLabel htmlFor="pageMetaTags" className="text-xs font-semibold text-slate-700">
        태그 (쉼표 구분, 최대 6개)
      </FieldLabel>
      <Input
        id="pageMetaTags"
        placeholder="CMS, SEO, GEO"
        list="page-meta-tag-options"
        {...register('pageMetaTags')}
      />
      <datalist id="page-meta-tag-options">
        {options.map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <p className="text-xs text-slate-500">
        태그 관리에 등록된 태그를 제안합니다. 중복은 저장 시 제거되고, 공개 화면에는 최대 6개까지 표시됩니다.
      </p>
    </div>
  );
}

const CONTENT_TYPE_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: '선택 안 함 (일반 본문)' },
  { value: 'ARTICLE', label: '일반 글 (ARTICLE)' },
  { value: 'PAGE', label: '페이지 (PAGE)' },
  { value: 'NOTICE', label: '공지 (NOTICE)' },
  { value: 'FAQ', label: 'FAQ (질문 아코디언)' },
  { value: 'GUIDE', label: '가이드 (단계 목차)' },
];

function FieldBlock({ children }: Readonly<{ children: ReactNode }>) {
  return <div className="rounded-lg border border-border bg-card p-4">{children}</div>;
}

function AccordionSection({
  title,
  subtitle,
  open,
  onToggle,
  children,
  emphasis = false,
}: Readonly<{
  title: string;
  subtitle?: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
  /** 기본·메타·SEO·SNS·GEO 계열 강조 섹션 */
  emphasis?: boolean;
}>) {
  const shell = 'overflow-hidden rounded-lg border border-border bg-card';
  const btn =
    'flex w-full items-center justify-between gap-3 px-4 py-3 text-left hover:bg-accent/60';
  const divider = 'border-t border-border';
  return (
    <section className={shell}>
      <button type="button" className={btn} aria-expanded={open} onClick={onToggle}>
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-foreground">{emphasis ? <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-muted-foreground/60" /> : null}{title}</p>
          {subtitle ? <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
        <span className="shrink-0 text-muted-foreground">{open ? '▴' : '▾'}</span>
      </button>
      {open ? <div className={`${divider} bg-card px-4 py-4`}>{children}</div> : null}
    </section>
  );
}

export type PropertiesAccordionState = Readonly<{
  base: boolean;
  meta: boolean;
  seo: boolean;
  social: boolean;
  i18n: boolean;
  geo: boolean;
  discovery: boolean;
}>;

export type ContentFormPropertiesModalBodyProps = Readonly<{
  contentId?: number | null;
  propertiesAccordion: PropertiesAccordionState;
  setPropertiesAccordion: Dispatch<SetStateAction<PropertiesAccordionState>>;
  register: UseFormRegister<ContentFormValues>;
  control: Control<ContentFormValues>;
  errors: FieldErrors<ContentFormValues>;
  fields: UseFieldArrayReturn<ContentFormValues, 'geoFaqItems', 'id'>['fields'];
  append: UseFieldArrayReturn<ContentFormValues, 'geoFaqItems', 'id'>['append'];
  remove: UseFieldArrayReturn<ContentFormValues, 'geoFaqItems', 'id'>['remove'];
  i18nAlternateFields: UseFieldArrayReturn<ContentFormValues, 'i18nAlternateItems', 'id'>['fields'];
  i18nAlternateAppend: UseFieldArrayReturn<ContentFormValues, 'i18nAlternateItems', 'id'>['append'];
  i18nAlternateRemove: UseFieldArrayReturn<ContentFormValues, 'i18nAlternateItems', 'id'>['remove'];
  slugInvalid: boolean;
  slugPreview: string;
  siteNodes: readonly SiteNode[];
  lockSiteNodeSelection: boolean;
}>;

/** 페이지 속성 모달 본문(아코디언·SEO·GEO·FAQ) — ContentForm 인지 복잡도 분리 */
export function ContentFormPropertiesModalBody({
  contentId,
  propertiesAccordion,
  setPropertiesAccordion,
  register,
  control,
  errors,
  fields,
  append,
  remove,
  i18nAlternateFields,
  i18nAlternateAppend,
  i18nAlternateRemove,
  slugInvalid,
  slugPreview,
  siteNodes,
  lockSiteNodeSelection,
}: ContentFormPropertiesModalBodyProps) {
  return (
    <div className="space-y-3">
      <AccordionSection
        emphasis
        title="기본"
        subtitle="페이지 제목, URL, 사이트 노드(경로) 등 기본 속성"
        open={propertiesAccordion.base}
        onToggle={() => setPropertiesAccordion((p) => ({ ...p, base: !p.base }))}
      >
        <div className="space-y-3">
          <ContentTaxonomyMappingSection contentId={contentId} />

          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel htmlFor="title" required className="text-xs font-semibold text-slate-700">
                페이지 제목
              </FieldLabel>
              <Input id="title" {...register('title')} />
              {errors.title ? <p className="text-xs text-destructive">{errors.title.message}</p> : null}
            </div>
          </FieldBlock>

          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel htmlFor="slug" required className="text-xs font-semibold text-slate-700">
                URL (slug segment) (공개주소)
              </FieldLabel>
              <Controller
                name="slug"
                control={control}
                render={({ field }) => (
                  <Input
                    id="slug"
                    placeholder="예: housing-loan-guide"
                    autoComplete="off"
                    aria-invalid={slugInvalid}
                    value={field.value ?? ''}
                    onChange={(e) => field.onChange(normalizeSlugSegmentInput(e.target.value))}
                    onBlur={(e) => {
                      field.onChange(normalizeSlugSegmentInput(e.target.value));
                      field.onBlur();
                    }}
                  />
                )}
              />
              <p className="text-xs text-muted-foreground">
                접속 URL: <span className="font-mono text-slate-600">{slugPreview}</span>
              </p>
              {slugInvalid ? (
                <p className="text-xs text-destructive">
                  URL (slug segment)은 소문자/숫자/대시(-)만 허용되며, 대시는 연속/양끝에 올 수 없습니다.
                </p>
              ) : null}
              {!slugInvalid && errors.slug ? (
                <p className="text-xs text-destructive">{errors.slug.message}</p>
              ) : null}
              {slugInvalid || errors.slug ? null : (
                <p className="text-xs text-slate-500">
                  소문자/숫자/대시(-)만 입력됩니다. 다른 문자는 자동으로 제거됩니다.
                </p>
              )}
            </div>
          </FieldBlock>

          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel htmlFor="siteNodeId" required={false} className="text-xs font-semibold text-slate-700">
                사이트 노드(카테고리 경로)
              </FieldLabel>
              <Select
                id="siteNodeId"
                disabled={lockSiteNodeSelection}
                className={[
                  'flex h-10 w-full rounded-md border px-3 py-2 text-sm',
                  lockSiteNodeSelection
                    ? 'cursor-not-allowed border-slate-200 bg-slate-50 text-slate-600'
                    : 'border-input bg-background',
                ].join(' ')}
                {...register('siteNodeId', {
                  setValueAs: (value) => (value === '' ? undefined : Number(value)),
                })}
              >
                <option value="">미지정</option>
                {siteNodes.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.path} ({n.name})
                  </option>
                ))}
              </Select>
            </div>
          </FieldBlock>

          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel htmlFor="expiresAt" className="text-xs font-semibold text-slate-700">
                만료 시각 (선택)
              </FieldLabel>
              {contentId == null ? (
                <>
                  <Input
                    id="expiresAt"
                    type="datetime-local"
                    {...register('expiresAt')}
                  />
                  <p className="text-xs text-slate-500">
                    비우면 만료 없이 계속 공개됩니다. 만료 시각이 지나면 공개
                    조회에서 제외되고 자동 아카이브됩니다. 미래 시각만
                    지정할 수 있습니다.
                  </p>
                </>
              ) : (
                <p className="text-xs text-slate-500">
                  예약 발행·만료 시각·리비전 이력은 편집 화면 상단의
                  「일정·이력」에서 관리합니다.
                </p>
              )}
              {errors.expiresAt ? (
                <p className="text-xs text-destructive">{errors.expiresAt.message}</p>
              ) : null}
            </div>
          </FieldBlock>

          <FieldBlock>
            <AuthorProfileSelectField control={control} />
          </FieldBlock>
        </div>
      </AccordionSection>

      <AccordionSection
        emphasis
        title="페이지 메타"
        subtitle="언어·유형·태그·통계 힌트(일부는 발행 시 자동 산출 가능)"
        open={propertiesAccordion.meta}
        onToggle={() => setPropertiesAccordion((p) => ({ ...p, meta: !p.meta }))}
      >
        <div className="space-y-3">
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel htmlFor="pageMetaSlug" className="text-xs font-semibold text-slate-700">
                  메타 slug (선택)
                </FieldLabel>
                <Input id="pageMetaSlug" placeholder="콘텐츠 slug와 별도로 둘 때" {...register('pageMetaSlug')} />
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="pageMetaLanguage" className="text-xs font-semibold text-slate-700">
                  언어 (BCP47)
                </FieldLabel>
                <Input id="pageMetaLanguage" placeholder="예: ko-KR" {...register('pageMetaLanguage')} />
              </div>
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel htmlFor="pageMetaRegion" className="text-xs font-semibold text-slate-700">
                  지역
                </FieldLabel>
                <Input id="pageMetaRegion" placeholder="예: KR" {...register('pageMetaRegion')} />
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="pageMetaContentType" className="text-xs font-semibold text-slate-700">
                  콘텐츠 유형
                </FieldLabel>
                <Controller
                  name="pageMetaContentType"
                  control={control}
                  render={({ field }) => {
                    const v = (typeof field.value === 'string' ? field.value : '').trim().toUpperCase();
                    const inList = CONTENT_TYPE_OPTIONS.some((o) => o.value === v);
                    return (
                      <Select
                        id="pageMetaContentType"
                        className={GEO_HINT_SELECT_CLASS}
                        value={v}
                        onChange={(e) => field.onChange(e.target.value)}
                        onBlur={field.onBlur}
                      >
                        {!inList && v.length > 0 ? <option value={v}>{`(기존 값) ${v}`}</option> : null}
                        {CONTENT_TYPE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </Select>
                    );
                  }}
                />
                <p className="text-xs text-slate-500">FAQ·가이드는 공개 화면 템플릿이 달라집니다.</p>
              </div>
            </div>
          </FieldBlock>
          <FieldBlock>
            <CategoryLabelField register={register} />
          </FieldBlock>
          <FieldBlock>
            <TagsField register={register} />
          </FieldBlock>
          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel htmlFor="pageMetaLayout" className="text-xs font-semibold text-slate-700">
                게시물 폭
              </FieldLabel>
              <Select id="pageMetaLayout" className={GEO_HINT_SELECT_CLASS} {...register('pageMetaLayout')}>
                <option value="">유형 기본값 (페이지=넓게, 그 외=좁게)</option>
                <option value="narrow">좁게 (기사 폭)</option>
                <option value="wide">넓게</option>
                <option value="full">전체 폭</option>
              </Select>
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-3">
              <div className="space-y-2">
                <FieldLabel htmlFor="pageMetaStatus" className="text-xs font-semibold text-slate-700">
                  상태 라벨
                </FieldLabel>
                <Input id="pageMetaStatus" placeholder="예: published" {...register('pageMetaStatus')} />
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="pageMetaReadingTime" className="text-xs font-semibold text-slate-700">
                  예상 읽기 시간(분)
                </FieldLabel>
                <Input id="pageMetaReadingTime" inputMode="numeric" {...register('pageMetaReadingTime')} />
                <p className="text-xs text-slate-500">공개 화면 바이라인에 표시됩니다. 0이면 숨깁니다.</p>
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="pageMetaWordCount" className="text-xs font-semibold text-slate-700">
                  단어 수 (힌트)
                </FieldLabel>
                <Input id="pageMetaWordCount" inputMode="numeric" {...register('pageMetaWordCount')} />
              </div>
            </div>
          </FieldBlock>
        </div>
      </AccordionSection>

      <AccordionSection
        emphasis
        title="검색·SNS (SEO)"
        subtitle="검색 결과/공유 미리보기에 사용되는 메타 정보"
        open={propertiesAccordion.seo}
        onToggle={() => setPropertiesAccordion((p) => ({ ...p, seo: !p.seo }))}
      >
        <p className="mb-4 text-xs text-muted-foreground">
          검색 결과·SNS 공유에 노출되는 정보입니다. 비워 두면 일부 항목은 페이지 제목·설명을 그대로 씁니다.
        </p>

        <div className="space-y-3">
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel htmlFor="seoTitle" required={false} className="text-xs font-semibold text-slate-700">
                  검색 결과 제목 (메타 title)
                </FieldLabel>
                <Input
                  id="seoTitle"
                  placeholder="비우면 페이지 제목과 동일하게 처리"
                  {...register('seoTitle')}
                />
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="seoOgImage" required={false} className="text-xs font-semibold text-slate-700">
                  대표 이미지 URL (OG / Twitter 카드)
                </FieldLabel>
                <Input id="seoOgImage" type="url" placeholder="https://..." {...register('seoOgImage')} />
              </div>
            </div>
          </FieldBlock>

          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel
                htmlFor="seoDescription"
                required={false}
                className="text-xs font-semibold text-slate-700"
              >
                검색 결과 설명 (메타 description)
              </FieldLabel>
              <textarea
                id="seoDescription"
                className="min-h-24 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm"
                placeholder="검색 스니펫에 표시될 한두 문단 요약"
                {...register('seoDescription')}
              />
            </div>
          </FieldBlock>

          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel htmlFor="seoKeywords" required={false} className="text-xs font-semibold text-slate-700">
                검색 키워드
              </FieldLabel>
              <Input
                id="seoKeywords"
                placeholder="쉼표로 구분 (예: 설치, 사용법)"
                {...register('seoKeywords')}
              />
            </div>
          </FieldBlock>

          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel htmlFor="seoFocusKeyword" className="text-xs font-semibold text-slate-700">
                  포커스 키워드
                </FieldLabel>
                <Input id="seoFocusKeyword" placeholder="내부 검수·리포트용" {...register('seoFocusKeyword')} />
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="seoSecondaryKeywords" className="text-xs font-semibold text-slate-700">
                  보조 키워드
                </FieldLabel>
                <Input
                  id="seoSecondaryKeywords"
                  placeholder="쉼표로 구분"
                  {...register('seoSecondaryKeywords')}
                />
              </div>
            </div>
          </FieldBlock>

          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel htmlFor="seoOgTitle" required={false} className="text-xs font-semibold text-slate-700">
                  Open Graph 제목
                </FieldLabel>
                <Input id="seoOgTitle" placeholder="비우면 검색 결과 제목과 동일" {...register('seoOgTitle')} />
              </div>
              <div className="space-y-2">
                <FieldLabel
                  htmlFor="seoOgDescription"
                  required={false}
                  className="text-xs font-semibold text-slate-700"
                >
                  Open Graph 설명
                </FieldLabel>
                <textarea
                  id="seoOgDescription"
                  className="min-h-20 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm"
                  placeholder="비우면 검색 결과 설명과 동일"
                  {...register('seoOgDescription')}
                />
              </div>
            </div>
          </FieldBlock>

          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel
                  htmlFor="seoCanonicalUrl"
                  required={false}
                  className="text-xs font-semibold text-slate-700"
                >
                  정규 URL (canonical)
                </FieldLabel>
                <Input
                  id="seoCanonicalUrl"
                  type="url"
                  placeholder="대표 URL (https://…/contents/…)"
                  {...register('seoCanonicalUrl')}
                />
                {errors.seoCanonicalUrl ? (
                  <p className="text-xs text-destructive">{errors.seoCanonicalUrl.message}</p>
                ) : null}
                <p className="text-xs text-slate-500">중복 URL이 있을 때 대표 주소를 지정합니다.</p>
              </div>
              <div className="space-y-2">
                <FieldLabel htmlFor="seoRobots" required={false} className="text-xs font-semibold text-slate-700">
                  검색 로봇 (robots)
                </FieldLabel>
                <Input
                  id="seoRobots"
                  placeholder="비우면 발행 시 기본값. 예: index,follow 또는 index,follow,max-image-preview:large"
                  list="seo-robots-presets"
                  {...register('seoRobots')}
                />
                <datalist id="seo-robots-presets">
                  <option value="index,follow" />
                  <option value="noindex,nofollow" />
                  <option value="index,nofollow" />
                  <option value="noindex,follow" />
                </datalist>
                <p className="text-xs text-slate-500">프리셋은 입력 시 제안으로 표시됩니다. Google 확장 지시문도 입력 가능합니다.</p>
              </div>
            </div>
          </FieldBlock>
        </div>
      </AccordionSection>

      <AccordionSection
        emphasis
        title="SNS 상세 (Open Graph / Twitter)"
        subtitle="og:* · twitter:* 표준 키. 비우면 위 SEO·OG 필드와 동일하게 채워 저장됩니다."
        open={propertiesAccordion.social}
        onToggle={() => setPropertiesAccordion((p) => ({ ...p, social: !p.social }))}
      >
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            비워 두면 바로 위 「검색·SNS(SEO)」의 검색 제목·설명·대표 이미지·OG 제목/설명이 적용됩니다. 플랫폼별 문구·이미지만 다르게 쓸 때만 채우면 됩니다.
          </p>
          <FieldBlock>
            <p className="mb-2 text-xs text-muted-foreground">Open Graph</p>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">og:title</FieldLabel>
                <Input placeholder="비우면 OG 제목/검색 제목 사용" {...register('socialOgTitle')} />
              </div>
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">og:type</FieldLabel>
                <Input placeholder="article" {...register('socialOgType')} />
              </div>
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel className="text-xs font-semibold text-slate-700">og:description</FieldLabel>
              <textarea
                className="min-h-20 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm"
                {...register('socialOgDescription')}
              />
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">og:url</FieldLabel>
                <Input type="url" placeholder="https://..." {...register('socialOgUrl')} />
                {errors.socialOgUrl ? (
                  <p className="text-xs text-destructive">{errors.socialOgUrl.message}</p>
                ) : null}
              </div>
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">og:image</FieldLabel>
                <Input type="url" placeholder="https://..." {...register('socialOgImage')} />
              </div>
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-4">
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">og:image:width</FieldLabel>
                <Input inputMode="numeric" {...register('socialOgImageWidth')} />
              </div>
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">og:image:height</FieldLabel>
                <Input inputMode="numeric" {...register('socialOgImageHeight')} />
              </div>
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">og:site_name</FieldLabel>
                <Input {...register('socialOgSiteName')} />
              </div>
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">og:locale</FieldLabel>
                <Input placeholder="ko_KR" {...register('socialOgLocale')} />
              </div>
            </div>
          </FieldBlock>
          <FieldBlock>
            <p className="mb-2 text-xs text-muted-foreground">Twitter / X</p>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">twitter:card</FieldLabel>
                <Input placeholder="summary_large_image" {...register('twitterCard')} />
              </div>
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">twitter:title</FieldLabel>
                <Input {...register('twitterTitle')} />
              </div>
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">twitter:description</FieldLabel>
                <textarea
                  className="min-h-16 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm"
                  {...register('twitterDescription')}
                />
              </div>
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">twitter:image</FieldLabel>
                <Input type="url" {...register('twitterImage')} />
              </div>
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">twitter:site</FieldLabel>
                <Input placeholder="@handle" {...register('twitterSite')} />
              </div>
              <div className="space-y-2">
                <FieldLabel className="text-xs font-semibold text-slate-700">twitter:creator</FieldLabel>
                <Input placeholder="@handle" {...register('twitterCreator')} />
              </div>
            </div>
          </FieldBlock>
        </div>
      </AccordionSection>

      <AccordionSection
        emphasis
        title="지식·요약 (GEO)"
        subtitle="요약/FAQ/LLM 힌트 등"
        open={propertiesAccordion.geo}
        onToggle={() => setPropertiesAccordion((p) => ({ ...p, geo: !p.geo }))}
      >
        <p className="mb-4 text-xs text-muted-foreground">
          검색·지식 패널·구조화 데이터에 활용할 요약과 자주 묻는 질문입니다. FAQ는 저장 시 JSON-LD FAQ 스키마로 변환됩니다. 「페이지 요약」은 검색 스니펫(description)과 용도가 다르며
          SEO와 자동 연동되지 않습니다.
        </p>

        <div className="space-y-2">
          <FieldLabel htmlFor="geoAiSummary" required={false}>
            페이지 요약
          </FieldLabel>
          <textarea
            id="geoAiSummary"
            className="min-h-28 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
            placeholder="이 페이지가 다루는 주제·핵심 메시지를 2~4문장으로 요약"
            {...register('geoAiSummary')}
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <FieldLabel className="text-sm font-medium" required={false}>
              자주 묻는 질문 (FAQ)
            </FieldLabel>
            <Button type="button" variant="outline" size="sm" onClick={() => append({ ...FAQ_EMPTY })}>
              <IconPlus className="mr-1" />
              질문 추가
            </Button>
          </div>
          <div className="space-y-4">
            {fields.map((field, index) => (
              <div key={field.id} className="space-y-3 rounded-md border border-border bg-muted/20 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-muted-foreground">FAQ {index + 1}</span>
                  {fields.length > 1 && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      onClick={() => remove(index)}
                    >
                      <IconTrash className="mr-1" />
                      삭제
                    </Button>
                  )}
                </div>
                <div className="space-y-2">
                  <FieldLabel htmlFor={`geoFaqItems.${index}.question`} required={false}>
                    질문
                  </FieldLabel>
                  <Input
                    id={`geoFaqItems.${index}.question`}
                    placeholder="질문을 입력하세요"
                    {...register(`geoFaqItems.${index}.question` as const)}
                  />
                </div>
                <div className="space-y-2">
                  <FieldLabel htmlFor={`geoFaqItems.${index}.answer`} required={false}>
                    답변
                  </FieldLabel>
                  <textarea
                    id={`geoFaqItems.${index}.answer`}
                    className="min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    placeholder="답변을 입력하세요"
                    {...register(`geoFaqItems.${index}.answer` as const)}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-6 space-y-3 border-t border-slate-200 pt-4">
          <p className="text-xs font-semibold text-slate-800">LLM · GEO 힌트</p>
          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel className="text-xs">핵심 포인트 (줄바꿈으로 구분)</FieldLabel>
              <textarea
                className="min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                placeholder="한 줄에 한 포인트"
                {...register('geoLlmKeyPointsText')}
              />
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel className="text-xs">토픽 (쉼표 구분)</FieldLabel>
                <Input {...register('geoLlmTopics')} />
              </div>
              <div className="space-y-2">
                <FieldLabel className="text-xs">엔티티 (쉼표 구분)</FieldLabel>
                <Input {...register('geoLlmEntities')} />
              </div>
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <GeoHintSelect
                id="geoSearchIntent"
                label="검색 의도"
                name="geoSearchIntent"
                options={GEO_SEARCH_INTENT_OPTIONS}
                control={control}
              />
              <GeoHintSelect
                id="geoAudience"
                label="대상 독자"
                name="geoAudience"
                options={GEO_AUDIENCE_OPTIONS}
                control={control}
              />
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <GeoHintSelect
                id="geoExpertiseLevel"
                label="전문도 수준"
                name="geoExpertiseLevel"
                options={GEO_EXPERTISE_LEVEL_OPTIONS}
                control={control}
              />
              <GeoHintSelect
                id="geoContentFreshness"
                label="콘텐츠 신선도"
                name="geoContentFreshness"
                options={GEO_CONTENT_FRESHNESS_OPTIONS}
                control={control}
              />
            </div>
          </FieldBlock>
        </div>
      </AccordionSection>

      <AccordionSection
        title="다국어 (hreflang)"
        subtitle="alternate 링크. 비우면 빈 배열로 저장됩니다."
        open={propertiesAccordion.i18n}
        onToggle={() => setPropertiesAccordion((p) => ({ ...p, i18n: !p.i18n }))}
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <FieldLabel className="text-sm font-medium">대체 언어·URL</FieldLabel>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => i18nAlternateAppend({ hreflang: '', href: '' })}
            >
              <IconPlus className="mr-1" />
              행 추가
            </Button>
          </div>
          {i18nAlternateFields.map((field, index) => (
            <div key={field.id} className="grid gap-3 rounded-md border border-border bg-muted/20 p-4 md:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel className="text-xs">hreflang</FieldLabel>
                <Input placeholder="ko, en …" {...register(`i18nAlternateItems.${index}.hreflang` as const)} />
              </div>
              <div className="flex flex-col gap-2">
                <FieldLabel className="text-xs">href</FieldLabel>
                <div className="flex gap-2">
                  <Input type="url" placeholder="https://..." {...register(`i18nAlternateItems.${index}.href` as const)} />
                  {i18nAlternateFields.length > 1 ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="shrink-0 text-destructive"
                      aria-label={`대체 언어·URL ${index + 1}행 삭제`}
                      onClick={() => i18nAlternateRemove(index)}
                    >
                      <IconTrash />
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          ))}
        </div>
      </AccordionSection>

      <AccordionSection
        title="탐색·연결 (discovery)"
        subtitle="시리즈·관련·추천 콘텐츠 slug·이전/다음 슬러그"
        open={propertiesAccordion.discovery}
        onToggle={() => setPropertiesAccordion((p) => ({ ...p, discovery: !p.discovery }))}
      >
        <div className="space-y-3">
          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel className="text-xs">시리즈 ID</FieldLabel>
              <Input {...register('discoverySeriesId')} />
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel className="text-xs">관련 콘텐츠 slug (쉼표)</FieldLabel>
              <Input placeholder="housing-loan-guide, savings-tips" {...register('discoveryRelatedSlugs')} />
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="space-y-2">
              <FieldLabel className="text-xs">추천 콘텐츠 slug (쉼표)</FieldLabel>
              <Input placeholder="mortgage-basics, interest-rates" {...register('discoveryRecommendedSlugs')} />
            </div>
          </FieldBlock>
          <FieldBlock>
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="space-y-2">
                <FieldLabel className="text-xs">이전 글 slug</FieldLabel>
                <Input {...register('discoveryPrevSlug')} />
              </div>
              <div className="space-y-2">
                <FieldLabel className="text-xs">다음 글 slug</FieldLabel>
                <Input {...register('discoveryNextSlug')} />
              </div>
            </div>
          </FieldBlock>
        </div>
      </AccordionSection>
    </div>
  );
}
