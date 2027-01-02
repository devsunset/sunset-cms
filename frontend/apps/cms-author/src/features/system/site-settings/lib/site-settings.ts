/**
 * 사이트 설정 토글 표시 순서와 상태 문구. 서버가 준 목록을 이 순서로 정렬해
 * 화면이 항상 같은 오와 열로 보이게 한다.
 */

export type SiteFeatureSetting = Readonly<{
  featureCode: string;
  label: string;
  description: string;
  effect: string;
  enabled: boolean;
  updatedBy: string | null;
  updatedAt: string | null;
}>;

const FEATURE_ORDER = [
  'SEARCH',
  'BANNER',
  'POPUP',
  'SITEMAP',
  'EXTERNAL_API',
  'CONSENT_BANNER',
] as const;

export function sortFeatureSettings(
  rows: readonly SiteFeatureSetting[],
): SiteFeatureSetting[] {
  const rank = (code: string) => {
    const index = (FEATURE_ORDER as readonly string[]).indexOf(code);
    return index === -1 ? FEATURE_ORDER.length : index;
  };
  return [...rows].sort((a, b) => rank(a.featureCode) - rank(b.featureCode));
}

export function featureStateLabel(enabled: boolean): string {
  return enabled ? '켜짐' : '꺼짐';
}

/** 토글을 끄기 전 확인 문구. 무엇이 실제로 막히는지 그대로 보여 준다. */
export function disableConfirmMessage(row: SiteFeatureSetting): string {
  return `${row.label} 기능을 끄시겠습니까?\n${row.effect}`;
}
