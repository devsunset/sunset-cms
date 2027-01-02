/**
 * 업로드 **허용 정책**(프론트 선검증). 백엔드와 완전히 동일하지 않을 수 있으나, UX상 먼저 막기 위해 사용한다.
 *
 * - `ASSET_UPLOAD_TYPE_CATALOG`: 허용 MIME·확장자·카테고리·파일당 최대 크기·미리보기 가능 여부.
 * - `ruleForFile` / `ruleForMime`: 파일 선택 시 허용 여부 판별(브라우저가 넣은 `file.type`이 빈 경우 확장자로 보조).
 * - `acceptAttributeValue` / `acceptImageAttributeValue`: `<input accept>` 문자열 생성.
 * - `formatBytes`: 용량 표시 공용(다른 화면에서도 import 가능).
 *
 * 카탈로그 확장 시 백엔드 허용 목록·보안 검토와 맞출 것(Phase B/C 주석 참고).
 */
export type AssetUploadCategory =
  | 'image'
  | 'document'
  | 'video'
  | 'audio'
  | 'archive'
  | 'design';

export type AssetUploadTypeRule = Readonly<{
  mime: string;
  ext: readonly string[];
  category: AssetUploadCategory;
  maxBytes: number;
  previewable: boolean;
}>;

// Phase A (권장) + Phase B/C는 정책 합의 후 확장.
export const ASSET_UPLOAD_TYPE_CATALOG: readonly AssetUploadTypeRule[] = [
  // images
  { mime: 'image/jpeg', ext: ['jpg', 'jpeg'], category: 'image', maxBytes: 20 * 1024 * 1024, previewable: true },
  { mime: 'image/png', ext: ['png'], category: 'image', maxBytes: 20 * 1024 * 1024, previewable: true },
  { mime: 'image/webp', ext: ['webp'], category: 'image', maxBytes: 20 * 1024 * 1024, previewable: true },
  { mime: 'image/gif', ext: ['gif'], category: 'image', maxBytes: 20 * 1024 * 1024, previewable: true },
  { mime: 'image/svg+xml', ext: ['svg'], category: 'image', maxBytes: 5 * 1024 * 1024, previewable: true },

  // documents
  { mime: 'application/pdf', ext: ['pdf'], category: 'document', maxBytes: 50 * 1024 * 1024, previewable: false },
  {
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ext: ['docx'],
    category: 'document',
    maxBytes: 50 * 1024 * 1024,
    previewable: false,
  },
  {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ext: ['xlsx'],
    category: 'document',
    maxBytes: 50 * 1024 * 1024,
    previewable: false,
  },
  {
    mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    ext: ['pptx'],
    category: 'document',
    maxBytes: 50 * 1024 * 1024,
    previewable: false,
  },
  { mime: 'text/plain', ext: ['txt'], category: 'document', maxBytes: 10 * 1024 * 1024, previewable: false },
  { mime: 'text/csv', ext: ['csv'], category: 'document', maxBytes: 10 * 1024 * 1024, previewable: false },

  // videos (업로드 후 포스터 썸네일·재생용 MP4 사본을 비동기 생성한다)
  { mime: 'video/mp4', ext: ['mp4', 'm4v'], category: 'video', maxBytes: 200 * 1024 * 1024, previewable: true },
  { mime: 'video/webm', ext: ['webm'], category: 'video', maxBytes: 200 * 1024 * 1024, previewable: true },
  { mime: 'video/quicktime', ext: ['mov'], category: 'video', maxBytes: 200 * 1024 * 1024, previewable: true },
] as const;

const RULE_BY_MIME = new Map<string, AssetUploadTypeRule>(
  ASSET_UPLOAD_TYPE_CATALOG.map((r) => [r.mime, r]),
);
const RULE_BY_EXT = new Map<string, AssetUploadTypeRule>(
  ASSET_UPLOAD_TYPE_CATALOG.flatMap((r) => r.ext.map((e) => [e, r] as const)),
);
const MIME_ALIASES = new Map<string, string>([
  ['application/x-zip-compressed', 'application/zip'],
  ['application/x-pdf', 'application/pdf'],
  // 일부 환경에서 xlsx를 ms-excel로 보고하는 경우가 있어 확장자로 재검증한다.
  ['application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
]);

function normalizeMime(mime: string): string {
  return mime.trim().toLowerCase();
}

function extensionOf(filename: string): string | null {
  const idx = filename.lastIndexOf('.');
  if (idx < 0 || idx === filename.length - 1) return null;
  return filename.slice(idx + 1).trim().toLowerCase();
}

export function ruleForMime(mime: string): AssetUploadTypeRule | undefined {
  const normalized = normalizeMime(mime);
  return RULE_BY_MIME.get(MIME_ALIASES.get(normalized) ?? normalized);
}

export function isAllowedMime(mime: string): boolean {
  return ruleForMime(mime) != null;
}

export function maxBytesForMime(mime: string): number | undefined {
  return ruleForMime(mime)?.maxBytes;
}

export function ruleForFile(file: Pick<File, 'type' | 'name'>): AssetUploadTypeRule | undefined {
  const byMime = ruleForMime(file.type);
  if (byMime) return byMime;
  const ext = extensionOf(file.name);
  return ext ? RULE_BY_EXT.get(ext) : undefined;
}

export function acceptAttributeValue(): string {
  const tokens = new Set<string>();
  for (const r of ASSET_UPLOAD_TYPE_CATALOG) {
    tokens.add(r.mime);
    for (const ext of r.ext) {
      tokens.add(`.${ext}`);
    }
  }
  return [...tokens].join(',');
}

export function acceptImageAttributeValue(): string {
  const tokens = new Set<string>();
  for (const r of ASSET_UPLOAD_TYPE_CATALOG) {
    if (r.category !== 'image') continue;
    tokens.add(r.mime);
    for (const ext of r.ext) {
      tokens.add(`.${ext}`);
    }
  }
  return [...tokens].join(',');
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < 3) {
    v /= 1024;
    i++;
  }
  let unit: string;
  switch (i) {
    case 0:
      unit = 'KB';
      break;
    case 1:
      unit = 'MB';
      break;
    case 2:
      unit = 'GB';
      break;
    default:
      unit = 'TB';
  }
  return `${v.toFixed(v >= 10 ? 1 : 2)} ${unit}`;
}

