import type { PublicBanner } from '../types/site';

/**
 * 배너 개인화 타게팅 + A/B 변형 선택 (클라이언트 판정).
 *
 * 서버는 활성·기간·언어까지만 걸러 내려주고, 방문자 조건은 브라우저에서만
 * 알 수 있어 여기서 판정한다.
 * - visitor: NEW(첫 방문) / RETURNING(재방문). 첫 방문 기록은 localStorage.
 * - device: MOBILE(<768) / TABLET(768~1023) / DESKTOP(≥1024) 화면 폭 기준.
 * - hourFrom/hourTo: 방문자 현지 시각(0~23). hourFrom>hourTo면 자정을 넘는 구간.
 * - weekdays: 0(일)~6(토) 배열.
 * 조건이 없는 배너는 모두에게 노출한다.
 *
 * A/B: 같은 placement+abGroup 배너는 변형 후보이며, 익명 방문자 키와 그룹
 * 코드 해시로 가중치(abWeight) 비율에 따라 하나만 고른다. 같은 방문자는
 * 항상 같은 변형을 본다(결정적 배정).
 */
export type BannerDevice = 'MOBILE' | 'TABLET' | 'DESKTOP';

export type VisitorContext = Readonly<{
  visitorKey: string;
  isNewVisitor: boolean;
  device: BannerDevice;
  hour: number;
  weekday: number;
}>;

const VISITOR_KEY_STORAGE = 'sunset:visitor-key';
const FIRST_VISIT_STORAGE = 'sunset:first-visit-at';

export function deviceFromWidth(width: number): BannerDevice {
  if (width < 768) return 'MOBILE';
  if (width < 1024) return 'TABLET';
  return 'DESKTOP';
}

function randomVisitorKey(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `v-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  }
}

let cachedVisitorContext: VisitorContext | null = null;

/**
 * 브라우저 방문자 컨텍스트를 읽는다. 첫 방문이면 방문자 키와 첫 방문 시각을
 * 기록하고 NEW로 판정한다. 저장소가 막힌 환경에서는 매번 신규로 본다.
 *
 * 같은 페이지 로드에서는 결과를 캐시한다. 슬롯마다 다시 읽으면 첫 슬롯이
 * 첫 방문 기록을 저장한 뒤라 같은 첫 페이지에서도 슬롯별로 NEW/RETURNING
 * 판정이 달라진다.
 */
export function readVisitorContext(now: Date = new Date()): VisitorContext {
  if (cachedVisitorContext) {
    return cachedVisitorContext;
  }
  let visitorKey = '';
  let isNewVisitor = true;
  try {
    visitorKey = window.localStorage.getItem(VISITOR_KEY_STORAGE) ?? '';
    const firstVisit = window.localStorage.getItem(FIRST_VISIT_STORAGE);
    isNewVisitor = firstVisit == null;
    if (!visitorKey) {
      visitorKey = randomVisitorKey();
      window.localStorage.setItem(VISITOR_KEY_STORAGE, visitorKey);
    }
    if (isNewVisitor) {
      window.localStorage.setItem(FIRST_VISIT_STORAGE, now.toISOString());
    }
  } catch {
    if (!visitorKey) visitorKey = randomVisitorKey();
  }
  cachedVisitorContext = {
    visitorKey,
    isNewVisitor,
    device: deviceFromWidth(window.innerWidth),
    hour: now.getHours(),
    weekday: now.getDay(),
  };
  return cachedVisitorContext;
}

function hourMatches(hour: number, from: number | undefined, to: number | undefined): boolean {
  if (from == null && to == null) return true;
  const start = from ?? 0;
  const end = to ?? 23;
  // 자정을 넘는 구간(예: 22~2시)은 양쪽 끝을 모두 포함한다.
  return start <= end ? hour >= start && hour <= end : hour >= start || hour <= end;
}

export function matchesTargeting(banner: PublicBanner, ctx: VisitorContext): boolean {
  const targeting = banner.targeting;
  if (!targeting) return true;
  if (targeting.visitor === 'NEW' && !ctx.isNewVisitor) return false;
  if (targeting.visitor === 'RETURNING' && ctx.isNewVisitor) return false;
  if (targeting.device && targeting.device !== ctx.device) return false;
  if (!hourMatches(ctx.hour, targeting.hourFrom, targeting.hourTo)) return false;
  if (
    Array.isArray(targeting.weekdays) &&
    targeting.weekdays.length > 0 &&
    !targeting.weekdays.includes(ctx.weekday)
  ) {
    return false;
  }
  return true;
}

/** 문자열 해시(FNV-1a). 방문자+그룹 조합을 0~1 구간 값으로 바꾼다. */
export function hashToUnitInterval(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) / 0x100000000;
}

/**
 * A/B 그룹 후보 중 방문자에게 배정된 변형 하나를 고른다.
 * 가중치 합이 100이 아니어도 비율로 정규화하고, 전부 0이면 첫 후보를 쓴다.
 */
export function pickAbVariant(
  candidates: readonly PublicBanner[],
  visitorKey: string,
  abGroup: string,
): PublicBanner | null {
  if (candidates.length === 0) return null;
  if (candidates.length === 1) return candidates[0];
  const totalWeight = candidates.reduce((sum, b) => sum + Math.max(0, b.abWeight ?? 50), 0);
  if (totalWeight <= 0) return candidates[0];
  const point = hashToUnitInterval(`${visitorKey}:${abGroup}`) * totalWeight;
  let accumulated = 0;
  for (const candidate of candidates) {
    accumulated += Math.max(0, candidate.abWeight ?? 50);
    if (point < accumulated) return candidate;
  }
  return candidates[candidates.length - 1];
}

/**
 * 슬롯 배너 최종 선택: 타게팅에 맞는 배너만 남기고, A/B 그룹은 변형 하나로
 * 줄인다. 원래 정렬(sortOrder) 순서는 유지한다.
 */
export function selectBannersForVisitor(
  banners: readonly PublicBanner[],
  ctx: VisitorContext,
): PublicBanner[] {
  const matched = banners.filter((banner) => matchesTargeting(banner, ctx));
  // A/B 세그먼트는 그룹+언어+타게팅이다(백엔드 승자 판정과 동일).
  // 언어·타게팅이 다른 변형은 서로 다른 실험이라 함께 묶지 않는다.
  const segmentOf = (banner: PublicBanner) =>
    `${banner.abGroup}\n${banner.locale ?? ''}\n${JSON.stringify(banner.targeting ?? null)}`;
  const groups = new Map<string, PublicBanner[]>();
  for (const banner of matched) {
    if (banner.abGroup) {
      const segment = segmentOf(banner);
      const list = groups.get(segment) ?? [];
      list.push(banner);
      groups.set(segment, list);
    }
  }
  const chosen = new Set<number>();
  for (const [segment, candidates] of groups) {
    const picked = pickAbVariant(candidates, ctx.visitorKey, segment);
    if (picked) chosen.add(picked.id);
  }
  return matched.filter((banner) => !banner.abGroup || chosen.has(banner.id));
}
