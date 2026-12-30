import { safeBindingHref } from '@sunset/cms-pages';

/**
 * 사이트 노드 `binding_params`의 템플릿별 설정 폼 모델.
 *
 * publish 해석 단일 지점은 `@sunset/cms-pages`의 `parseBindingParams`이며,
 * 여기서 만드는 키·값 규칙은 그 해석과 일치해야 한다(docs/architecture/publish-structure.md).
 * 폼이 다루지 않는 키(미지 키·다른 템플릿 키)는 그대로 보존한다.
 */

export type BindingValues = Record<string, unknown>;

export type BindingTemplateKind =
  'home' | 'landing' | 'sectionHub' | 'list' | 'unknown';

const LIST_TEMPLATE_KEYS: ReadonlySet<string> = new Set([
  'DEFAULT',
  'MENU1',
  'MENU2',
  'MENU3',
  'MENU4',
  'MENU5',
  'BOARD',
  'CARD_LIST',
  'GALLERY_LIST',
]);

export function bindingTemplateKind(
  bindingRef: string | null | undefined,
): BindingTemplateKind {
  const key = (bindingRef ?? '').trim();
  if (key === 'HOME_MAIN') return 'home';
  if (key === 'LANDING') return 'landing';
  if (key === 'SECTION_HUB') return 'sectionHub';
  if (LIST_TEMPLATE_KEYS.has(key)) return 'list';
  return 'unknown';
}

/** 템플릿별 폼 섹션 노출 여부. publish 화면이 실제로 쓰는 키만 보여 준다. */
export type BindingFormSections = Readonly<{
  /** 제목·설명·히어로 이미지·CTA */
  hero: boolean;
  /** 제목·설명만(목록 템플릿) */
  listHeader: boolean;
  /** listStyle·pageSize·showSearch */
  listOptions: boolean;
  features: boolean;
  stats: boolean;
  quickLinks: boolean;
  /** 홈 섹션 표시·순서 */
  homeSections: boolean;
}>;

export function bindingFormSections(
  kind: BindingTemplateKind,
): BindingFormSections {
  switch (kind) {
    case 'home':
      // 홈 히어로 문구(제목·부제·설명·이미지·CTA)도 binding_params로 편집한다.
      return {
        hero: true,
        listHeader: false,
        listOptions: false,
        features: true,
        stats: true,
        quickLinks: false,
        homeSections: true,
      };
    case 'landing':
      return {
        hero: true,
        listHeader: false,
        listOptions: false,
        features: true,
        stats: true,
        quickLinks: true,
        homeSections: false,
      };
    case 'sectionHub':
      return {
        hero: true,
        listHeader: false,
        listOptions: true,
        features: true,
        stats: true,
        quickLinks: true,
        homeSections: false,
      };
    case 'list':
      return {
        hero: false,
        listHeader: true,
        listOptions: true,
        features: false,
        stats: false,
        quickLinks: false,
        homeSections: false,
      };
    default:
      return {
        hero: false,
        listHeader: false,
        listOptions: false,
        features: false,
        stats: false,
        quickLinks: false,
        homeSections: false,
      };
  }
}

export const HOME_SECTION_OPTIONS = [
  { key: 'hero', label: '히어로' },
  { key: 'quickMenu', label: '빠른 메뉴' },
  { key: 'stats', label: '지표' },
  { key: 'latest', label: '최신 콘텐츠' },
  { key: 'features', label: '기능 소개' },
  { key: 'cta', label: '시작 안내(CTA)' },
] as const;

export type HomeSectionKey = (typeof HOME_SECTION_OPTIONS)[number]['key'];

const HOME_SECTION_KEYS: readonly string[] = HOME_SECTION_OPTIONS.map(
  (option) => option.key,
);

export const LIST_STYLE_OPTIONS = [
  { value: '', label: '템플릿 기본' },
  { value: 'article', label: '기사 행' },
  { value: 'board', label: '게시판' },
  { value: 'card', label: '카드' },
  { value: 'gallery', label: '갤러리' },
] as const;

export const PAGE_SIZE_MIN = 5;
export const PAGE_SIZE_MAX = 50;
export const PAGE_SIZE_DEFAULT = 20;
export const FEATURES_MAX = 12;
export const STATS_MAX = 6;
export const QUICK_LINKS_MAX = 12;

function isRecord(value: unknown): value is BindingValues {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

function rawValue(params: BindingValues, key: string): unknown {
  return new Map(Object.entries(params)).get(key);
}

function rawString(params: BindingValues, key: string): string {
  const value = rawValue(params, key);
  return typeof value === 'string' ? value : '';
}

/** 동적 키 기록은 Map 경유로 한다(객체 주입 경고 회피·키 보존). */
function toEntryMap(params: BindingValues): Map<string, unknown> {
  return new Map(Object.entries(params));
}

function fromEntryMap(map: Map<string, unknown>): BindingValues {
  return Object.fromEntries(map) as BindingValues;
}

/**
 * publish와 같은 우선순위로 문자열 값을 읽는다.
 * 평면 키가 우선하고, 없으면 `hero` 하위 객체, 히어로 이미지는 `imageUrl`도 본다.
 */
export function readBindingString(
  params: BindingValues | null | undefined,
  key: string,
): string {
  const root: BindingValues = isRecord(params) ? params : {};
  const flat = rawString(root, key);
  if (flat.length > 0) return flat;
  if (key === 'heroImageUrl') {
    const imageUrl = rawString(root, 'imageUrl');
    if (imageUrl.length > 0) return imageUrl;
  }
  const hero = rawValue(root, 'hero');
  if (isRecord(hero)) {
    const nested = rawString(hero, key);
    if (nested.length > 0) return nested;
    if (key === 'heroImageUrl') return rawString(hero, 'imageUrl');
  }
  return '';
}

/**
 * 문자열 키를 평면 키로 기록한다. 빈 값이면 키를 제거하고,
 * publish가 폴백으로 읽는 `hero` 하위 값·`imageUrl`도 함께 지워
 * 지운 값이 다시 나타나지 않게 한다. 그 외 키는 보존한다.
 */
export function patchBindingString(
  params: BindingValues | null | undefined,
  key: string,
  value: string,
): BindingValues {
  const next = toEntryMap(isRecord(params) ? params : {});
  const hero = next.get('hero');
  if (isRecord(hero)) {
    const nextHero = toEntryMap(hero);
    nextHero.delete(key);
    if (key === 'heroImageUrl') nextHero.delete('imageUrl');
    if (nextHero.size > 0) {
      next.set('hero', fromEntryMap(nextHero));
    } else {
      next.delete('hero');
    }
  }
  if (key === 'heroImageUrl') next.delete('imageUrl');
  if (value.length > 0) {
    next.set(key, value);
  } else {
    next.delete(key);
  }
  return fromEntryMap(next);
}

export function patchBindingValue(
  params: BindingValues | null | undefined,
  key: string,
  value: unknown,
): BindingValues {
  const next = toEntryMap(isRecord(params) ? params : {});
  if (value === undefined) {
    next.delete(key);
  } else {
    next.set(key, value);
  }
  return fromEntryMap(next);
}

/** 배열 항목을 편집용 레코드로 읽는다(미지 키 보존, 비레코드는 제외). */
export function readBindingItems(
  params: BindingValues | null | undefined,
  key: string,
): BindingValues[] {
  const root: BindingValues = isRecord(params) ? params : {};
  const value = rawValue(root, key);
  if (!Array.isArray(value)) return [];
  return value.filter(isRecord).map((item) => ({ ...item }));
}

export function readItemString(item: BindingValues, key: string): string {
  return rawString(item, key);
}

export function patchItemString(
  item: BindingValues,
  key: string,
  value: string,
): BindingValues {
  const next = toEntryMap(item);
  if (value.length > 0) {
    next.set(key, value);
  } else {
    next.delete(key);
  }
  return fromEntryMap(next);
}

/** 홈 섹션 표시 순서. 미설정이면 전체 기본 순서, 미지 키는 제외한다. */
export function readHomeSections(
  params: BindingValues | null | undefined,
): HomeSectionKey[] {
  const root: BindingValues = isRecord(params) ? params : {};
  const value = rawValue(root, 'sections');
  if (!Array.isArray(value)) return [...HOME_SECTION_KEYS] as HomeSectionKey[];
  const known = value.filter(
    (entry): entry is HomeSectionKey =>
      typeof entry === 'string' && HOME_SECTION_KEYS.includes(entry),
  );
  const deduped = [...new Set(known)];
  return deduped.length > 0
    ? deduped
    : ([...HOME_SECTION_KEYS] as HomeSectionKey[]);
}

export function isHomeSectionsDefault(
  params: BindingValues | null | undefined,
): boolean {
  const root: BindingValues = isRecord(params) ? params : {};
  return !Array.isArray(rawValue(root, 'sections'));
}

const HREF_KEYS = ['ctaHref', 'secondaryHref', 'heroImageUrl'] as const;

function isSafeHref(value: string): boolean {
  return value.trim().length === 0 || safeBindingHref(value).length > 0;
}

/**
 * 저장 전 검증. publish가 조용히 무시하는 값(위험 링크·범위 밖 pageSize·
 * 짝이 맞지 않는 CTA·미완성 항목)을 운영자에게 먼저 알린다.
 * 현재 템플릿이 쓰지 않는 키는 검증하지 않는다(다른 템플릿 전환 시 보존).
 */
export function validateBindingParams(
  params: BindingValues | null | undefined,
  bindingRef: string | null | undefined,
): string[] {
  const kind = bindingTemplateKind(bindingRef);
  if (kind === 'unknown') return [];
  const sections = bindingFormSections(kind);
  const root: BindingValues = isRecord(params) ? params : {};
  const errors: string[] = [];

  if (sections.hero) {
    for (const key of HREF_KEYS) {
      if (!isSafeHref(readBindingString(root, key))) {
        errors.push(
          '링크는 내부 경로(/…), https://, mailto:, tel: 만 사용할 수 있습니다.',
        );
        break;
      }
    }
    const ctaLabel = readBindingString(root, 'ctaLabel').trim();
    const ctaHref = readBindingString(root, 'ctaHref').trim();
    if (ctaLabel.length > 0 !== ctaHref.length > 0) {
      errors.push('주 버튼은 문구와 링크를 함께 입력해야 표시됩니다.');
    }
    const secondaryLabel = readBindingString(root, 'secondaryLabel').trim();
    const secondaryHref = readBindingString(root, 'secondaryHref').trim();
    if (secondaryLabel.length > 0 !== secondaryHref.length > 0) {
      errors.push('보조 버튼은 문구와 링크를 함께 입력해야 표시됩니다.');
    }
  }

  if (sections.listOptions) {
    const pageSize = rawValue(root, 'pageSize');
    if (
      pageSize !== undefined &&
      (typeof pageSize !== 'number' ||
        !Number.isInteger(pageSize) ||
        pageSize < PAGE_SIZE_MIN ||
        pageSize > PAGE_SIZE_MAX)
    ) {
      errors.push(
        `페이지당 개수는 ${PAGE_SIZE_MIN}~${PAGE_SIZE_MAX} 사이 정수여야 합니다.`,
      );
    }
  }

  if (sections.features) {
    const features = readBindingItems(root, 'features');
    if (
      features.some(
        (item) =>
          readItemString(item, 'title').trim().length === 0 &&
          Object.keys(item).length > 0,
      )
    ) {
      errors.push('기능 항목은 제목을 입력해야 표시됩니다.');
    }
    if (features.some((item) => !isSafeHref(readItemString(item, 'href')))) {
      errors.push('기능 링크 형식이 올바르지 않습니다.');
    }
  }

  if (sections.stats) {
    const stats = readBindingItems(root, 'stats');
    if (
      stats.some((item) => {
        const value = readItemString(item, 'value').trim();
        const label = readItemString(item, 'label').trim();
        return value.length > 0 !== label.length > 0;
      })
    ) {
      errors.push('지표 항목은 값과 설명을 함께 입력해야 표시됩니다.');
    }
  }

  if (sections.quickLinks) {
    const quickLinks = readBindingItems(root, 'quickLinks');
    if (
      quickLinks.some((item) => {
        const label =
          readItemString(item, 'label').trim() ||
          readItemString(item, 'title').trim();
        const href = readItemString(item, 'href').trim();
        return label.length > 0 !== href.length > 0;
      })
    ) {
      errors.push('바로가기 항목은 이름과 링크를 함께 입력해야 표시됩니다.');
    }
    if (quickLinks.some((item) => !isSafeHref(readItemString(item, 'href')))) {
      errors.push('바로가기 링크 형식이 올바르지 않습니다.');
    }
  }

  return errors;
}

function trimItem(item: BindingValues): BindingValues {
  const next = new Map<string, unknown>();
  for (const [key, value] of Object.entries(item)) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length > 0) next.set(key, trimmed);
    } else if (value !== undefined && value !== null) {
      next.set(key, value);
    }
  }
  return fromEntryMap(next);
}

function normalizeItems(
  params: Map<string, unknown>,
  key: string,
  keep: (item: BindingValues) => boolean,
  max: number,
): void {
  const value = params.get(key);
  if (!Array.isArray(value)) return;
  const items = value.filter(isRecord).map(trimItem).filter(keep).slice(0, max);
  if (items.length > 0) {
    params.set(key, items);
  } else {
    params.delete(key);
  }
}

/**
 * 저장 직전 정리: 빈 문자열·미완성 항목·빈 배열을 제거하고 공백을 다듬는다.
 * 미지 키와 다른 템플릿 키는 보존한다. 결과가 비면 null(미설정)로 저장한다.
 */
export function normalizeBindingParams(
  params: BindingValues | null | undefined,
): BindingValues | null {
  if (!isRecord(params)) return null;
  const next = toEntryMap(params);

  for (const [key, value] of next) {
    if (typeof value === 'string') {
      const trimmed = value.trim();
      if (trimmed.length > 0) {
        next.set(key, trimmed);
      } else {
        next.delete(key);
      }
    }
  }

  normalizeItems(
    next,
    'features',
    (item) => readItemString(item, 'title').length > 0,
    FEATURES_MAX,
  );
  normalizeItems(
    next,
    'stats',
    (item) =>
      readItemString(item, 'value').length > 0 &&
      readItemString(item, 'label').length > 0,
    STATS_MAX,
  );
  normalizeItems(
    next,
    'quickLinks',
    (item) =>
      (readItemString(item, 'label').length > 0 ||
        readItemString(item, 'title').length > 0) &&
      readItemString(item, 'href').length > 0,
    QUICK_LINKS_MAX,
  );

  const sections = next.get('sections');
  if (Array.isArray(sections)) {
    const known = [
      ...new Set(
        sections.filter(
          (entry): entry is string =>
            typeof entry === 'string' && HOME_SECTION_KEYS.includes(entry),
        ),
      ),
    ];
    if (known.length > 0) {
      next.set('sections', known);
    } else {
      next.delete('sections');
    }
  }

  return next.size > 0 ? fromEntryMap(next) : null;
}

/** 고급(JSON) 모드 입력 파싱. 객체가 아니면 오류 메시지를 돌려준다. */
export function parseBindingParamsJson(
  text: string,
): { ok: true; params: BindingValues | null } | { ok: false; error: string } {
  const trimmed = text.trim();
  if (trimmed.length === 0) return { ok: true, params: null };
  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed) as unknown;
  } catch {
    return { ok: false, error: 'JSON 형식이 올바르지 않습니다.' };
  }
  if (!isRecord(parsed)) {
    return { ok: false, error: 'JSON 객체({ … }) 형태로 입력해야 합니다.' };
  }
  return { ok: true, params: parsed };
}
