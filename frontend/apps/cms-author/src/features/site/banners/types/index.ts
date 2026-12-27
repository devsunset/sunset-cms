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
}>;
