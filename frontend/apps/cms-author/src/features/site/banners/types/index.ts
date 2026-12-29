/** 개인화 노출 규칙. 조건이 없으면 모두에게 노출한다. */
export type BannerTargeting = Readonly<{
  visitor?: 'NEW' | 'RETURNING';
  device?: 'MOBILE' | 'TABLET' | 'DESKTOP';
  hourFrom?: number;
  hourTo?: number;
  /** 0(일)~6(토) */
  weekdays?: readonly number[];
}>;

export type BannerItem = Readonly<{
  id: number;
  title: string;
  placementCode: string;
  imageUrl?: string | null;
  bodyHtml?: string | null;
  linkUrl?: string | null;
  targetWindow: string;
  sortOrder?: number | null;
  active: boolean;
  /** 노출 언어(ko/en). null이면 모든 언어. */
  locale?: string | null;
  targeting?: BannerTargeting | null;
  abGroup?: string | null;
  abVariant?: string | null;
  abWeight?: number | null;
}>;

export type BannerWriteRequest = Readonly<{
  title: string;
  placementCode: string;
  imageUrl?: string | null;
  bodyHtml?: string | null;
  linkUrl?: string | null;
  targetWindow: string;
  sortOrder?: number | null;
  active: boolean;
  locale?: string | null;
  targeting?: BannerTargeting | null;
  abGroup?: string | null;
  abVariant?: string | null;
  abWeight?: number | null;
}>;

/** 배너 성과 집계 (GET /api/admin/site/banners/stats). */
export type BannerStatsItem = Readonly<{
  bannerId: number;
  title: string;
  placementCode: string;
  abGroup?: string | null;
  abVariant?: string | null;
  abWeight?: number | null;
  impressions: number;
  clicks: number;
  ctr: number;
  /** A/B 자동 승자 상태(NOT_AB·RUNNING·TIE·AUTO_WINNER 등). */
  abStatus?: string | null;
  /** 승자 자동 적용 시각(ISO). 없으면 null. */
  abWinnerAt?: string | null;
  abAutoWinnerEnabled?: boolean;
  /** 승자 판정 최소 노출 수(변형별). */
  abMinImpressions?: number;
}>;
