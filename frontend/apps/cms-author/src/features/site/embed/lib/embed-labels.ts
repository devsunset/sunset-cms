import type { EmbedTheme } from '@/features/site/embed/types';

export function embedThemeLabel(theme: EmbedTheme): string {
  switch (theme) {
    case 'AUTO':
      return '자동(방문자 설정 따름)';
    case 'LIGHT':
      return '밝은 테마';
    case 'DARK':
      return '어두운 테마';
  }
}

export const EMBED_THEME_OPTIONS: readonly EmbedTheme[] = ['AUTO', 'LIGHT', 'DARK'];

/** 입력란의 줄바꿈·쉼표 구분 도메인 목록을 배열로 바꾼다. */
export function parseDomainInput(raw: string): string[] {
  return raw
    .split(/[\n,]/)
    .map((domain) => domain.trim())
    .filter((domain) => domain.length > 0);
}
