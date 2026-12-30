import type { ScreenBindingValues } from '../types';

/**
 * 코딩 구성 화면(홈·서브페이지 템플릿)의 운영자 설정 해석 단일 지점.
 *
 * 사이트 노드의 `binding_params`(JSON)가 화면으로 그대로 내려오므로,
 * 각 템플릿은 여기서 검증된 값만 쓴다. 잘못된 타입·빈 문자열은 기본값으로
 * 떨어져 화면이 깨지지 않는다. 지원 키는 docs/architecture/publish-structure.md 참고.
 */

export type ListStyle = 'article' | 'board' | 'card' | 'gallery';

export type BindingLink = Readonly<{
  label: string;
  href: string;
  description?: string;
}>;

export type BindingFeature = Readonly<{
  title: string;
  description: string;
  href?: string;
  label?: string;
}>;

export type BindingStat = Readonly<{ value: string; label: string }>;

export type ParsedBindingValues = Readonly<{
  eyebrow: string;
  title: string;
  /** 홈 히어로 제목 아래 큰 문구(다른 템플릿은 쓰지 않는다). */
  subtitle: string;
  description: string;
  heroImageUrl: string;
  ctaLabel: string;
  ctaHref: string;
  secondaryLabel: string;
  secondaryHref: string;
  listStyle: ListStyle | null;
  pageSize: number | null;
  showSearch: boolean;
  sections: readonly string[] | null;
  features: readonly BindingFeature[];
  /** binding_params에 features 키가 명시됐는지. 빈 배열이면 기본 기능을 되살리지 않는다. */
  featuresConfigured: boolean;
  stats: readonly BindingStat[];
  quickLinks: readonly BindingLink[];
}>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return value != null && typeof value === 'object' && !Array.isArray(value);
}

function str(record: Record<string, unknown>, key: string): string {
  const value = new Map(Object.entries(record)).get(key);
  return typeof value === 'string' ? value.trim() : '';
}

/** 내부 경로·http(s)·mailto·tel만 허용한다(프로토콜 상대 주소 차단). */
export function safeBindingHref(href: string): string {
  const value = href.trim().replace(/[\u0000-\u0020]/g, '');
  if (!value || value.includes('\\') || value.startsWith('//')) return '';
  if (value.startsWith('/') || value.startsWith('#')) return value;
  return /^(https?:\/\/|mailto:|tel:)/i.test(value) ? value : '';
}

function parseListStyle(value: unknown): ListStyle | null {
  return value === 'article' ||
    value === 'board' ||
    value === 'card' ||
    value === 'gallery'
    ? value
    : null;
}

function parsePageSize(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  const size = Math.round(value);
  return size >= 5 && size <= 50 ? size : null;
}

function parseFeatures(value: unknown): BindingFeature[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((item) => ({
      title: str(item, 'title'),
      description: str(item, 'description'),
      href: safeBindingHref(str(item, 'href')) || undefined,
      label: str(item, 'label') || undefined,
    }))
    .filter((item) => item.title.length > 0)
    .slice(0, 12);
}

function parseStats(value: unknown): BindingStat[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((item) => ({ value: str(item, 'value'), label: str(item, 'label') }))
    .filter((item) => item.value.length > 0 && item.label.length > 0)
    .slice(0, 6);
}

function parseQuickLinks(value: unknown): BindingLink[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(isRecord)
    .map((item) => ({
      label: str(item, 'label') || str(item, 'title'),
      href: safeBindingHref(str(item, 'href')),
      description: str(item, 'description') || undefined,
    }))
    .filter((item) => item.label.length > 0 && item.href.length > 0)
    .slice(0, 12);
}

export function parseBindingParams(
  params: ScreenBindingValues,
): ParsedBindingValues {
  const root: Record<string, unknown> = isRecord(params) ? params : {};
  // hero 하위 객체와 평면 키를 모두 받는다(평면 키 우선).
  const hero: Record<string, unknown> = isRecord(root.hero) ? root.hero : {};
  const pick = (key: string): string => str(root, key) || str(hero, key);
  const sections = Array.isArray(root.sections)
    ? root.sections
        .filter(
          (v): v is string => typeof v === 'string' && v.trim().length > 0,
        )
        .map((v) => v.trim())
    : null;
  return {
    eyebrow: pick('eyebrow'),
    title: pick('title'),
    subtitle: pick('subtitle'),
    description: pick('description'),
    heroImageUrl: safeBindingHref(pick('heroImageUrl') || pick('imageUrl')),
    ctaLabel: pick('ctaLabel'),
    ctaHref: safeBindingHref(pick('ctaHref')),
    secondaryLabel: pick('secondaryLabel'),
    secondaryHref: safeBindingHref(pick('secondaryHref')),
    listStyle: parseListStyle(root.listStyle),
    pageSize: parsePageSize(root.pageSize),
    showSearch: root.showSearch !== false,
    sections,
    features: parseFeatures(root.features),
    featuresConfigured: Array.isArray(root.features),
    stats: parseStats(root.stats),
    quickLinks: parseQuickLinks(root.quickLinks),
  };
}
