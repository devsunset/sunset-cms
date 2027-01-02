/**
 * 브랜딩 폼 검증. 서버 검증(매직 바이트·크기·형식)이 최종 기준이고,
 * 여기서는 업로드 전에 명백한 오류를 먼저 알려 준다.
 */

export const LOGO_MAX_BYTES = 1024 * 1024;
export const FAVICON_MAX_BYTES = 256 * 1024;

const LOGO_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const FAVICON_TYPES = [...LOGO_TYPES, 'image/x-icon', 'image/vnd.microsoft.icon'];

export function validateBrandingFile(
  file: Pick<File, 'name' | 'size' | 'type'>,
  kind: 'logo' | 'favicon',
): string | null {
  const maxBytes = kind === 'logo' ? LOGO_MAX_BYTES : FAVICON_MAX_BYTES;
  if (file.size === 0) {
    return '빈 파일은 업로드할 수 없습니다.';
  }
  if (file.size > maxBytes) {
    return `파일이 너무 큽니다. 최대 ${maxBytes / 1024}KB까지 업로드할 수 있습니다.`;
  }
  const allowed = kind === 'logo' ? LOGO_TYPES : FAVICON_TYPES;
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith('.svg') || file.type === 'image/svg+xml') {
    return 'SVG는 스크립트를 품을 수 있어 지원하지 않습니다. PNG·JPEG·GIF·WebP로 올려 주세요.';
  }
  if (file.type !== '' && !allowed.includes(file.type)) {
    return kind === 'logo'
      ? 'PNG·JPEG·GIF·WebP 파일만 업로드할 수 있습니다.'
      : 'PNG·JPEG·GIF·WebP·ICO 파일만 업로드할 수 있습니다.';
  }
  return null;
}

/** #RGB·#RRGGBB 입력을 #RRGGBB로 정규화한다. 비어 있으면 null(기본값), 틀리면 undefined. */
export function normalizePrimaryColor(raw: string): string | null | undefined {
  const value = raw.trim();
  if (value === '') return null;
  const short = /^#([0-9A-Fa-f]{3})$/.exec(value);
  if (short?.[1] != null) {
    const [r, g, b] = short[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  if (/^#[0-9A-Fa-f]{6}$/.test(value)) {
    return value.toUpperCase();
  }
  return undefined;
}

export function validateSiteName(raw: string): string | null {
  if (raw.trim().length > 80) {
    return '사이트 이름은 80자 이하여야 합니다.';
  }
  return null;
}
