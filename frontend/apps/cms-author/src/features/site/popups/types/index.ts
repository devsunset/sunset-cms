export type PopupItem = Readonly<{
  id: number;
  title: string;
  channel: string;
  targetPath?: string | null;
  contentType: string;
  bodyHtml?: string | null;
  imageUrl?: string | null;
  linkUrl?: string | null;
  priority?: number | null;
  dismissPolicy: 'NONE' | 'ONE_DAY' | 'DAYS' | 'UNTIL_END';
  dismissDays?: number | null;
  active: boolean;
}>;

export type PopupWriteRequest = Readonly<{
  title: string;
  channel: string;
  targetPath?: string | null;
  contentType: string;
  bodyHtml?: string | null;
  imageUrl?: string | null;
  linkUrl?: string | null;
  priority?: number | null;
  dismissPolicy: 'NONE' | 'ONE_DAY' | 'DAYS' | 'UNTIL_END';
  dismissDays?: number | null;
  active: boolean;
}>;
