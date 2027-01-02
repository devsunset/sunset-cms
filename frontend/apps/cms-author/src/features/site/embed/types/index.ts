export type EmbedTheme = 'AUTO' | 'LIGHT' | 'DARK';

export type ContentEmbed = Readonly<{
  id: number;
  name: string;
  contentSlug: string;
  contentTitle: string | null;
  contentPublished: boolean;
  embedKey: string;
  allowedDomains: readonly string[];
  theme: EmbedTheme;
  maxWidthPx: number;
  showTitle: boolean;
  enabled: boolean;
  viewCount: number;
  lastViewedAt: string | null;
  snippet: string;
  scriptUrl: string;
  jsonUrl: string;
  createdAt: string | null;
  updatedAt: string | null;
}>;

export type EmbedUpsertRequest = Readonly<{
  name: string;
  contentSlug: string;
  allowedDomains: readonly string[];
  theme: EmbedTheme;
  maxWidthPx: number;
  showTitle: boolean;
  enabled: boolean;
}>;
