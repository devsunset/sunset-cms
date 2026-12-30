import { safeMediaUrl } from '../blocks/simple/definitions';
import type { AnyContentBlock } from '../manifest';

function isImageBlock(
  block: AnyContentBlock,
): block is AnyContentBlock & { data: any } {
  return block.type === 'IMAGE';
}

export function publishApiBase(): string {
  if (typeof process === 'undefined' || process.env == null) {
    return '';
  }
  const raw = process.env.NEXT_PUBLIC_PUBLISH_API_URL;
  return typeof raw === 'string' && raw.length > 0
    ? raw.replace(/\/$/, '')
    : '';
}

/**
 * 동일 호스트에서 storageUuid 렌더 URL 접두사.
 * - Publish 공개 프론트: `/assets/` (예: cms-publish의 `app/assets/[storageUuid]/[resource]`)
 * - Author 관리 스튜디오: `/asset/admin/` (예: cms-author의 프록시·리다이렉트 라우트)
 * 미설정 시 Publish 규칙(`/assets/`)을 유지한다.
 */
function sameOriginStorageAssetsPrefix(): string {
  if (typeof process === 'undefined' || process.env == null) {
    return '/assets/';
  }
  const shell = process.env.NEXT_PUBLIC_CMS_SHELL;
  return shell === 'author' ? '/asset/admin/' : '/assets/';
}

function normalizeStorageUuid(raw: string | null | undefined): string | null {
  if (raw == null) {
    return null;
  }
  const t = raw.trim().toLowerCase();
  return /^[a-f0-9]{32}$/.test(t) ? t : null;
}

function normalizeResourceSegment(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return '';
  }
  // already encoded resource(%EA%B0%80...) can exist in legacy data.
  try {
    return decodeURIComponent(trimmed);
  } catch {
    return trimmed;
  }
}

function webPublishPath(data: any): string {
  const raw = data.webPublishResource;
  if (typeof raw === 'string') {
    return normalizeResourceSegment(raw);
  }
  return '';
}

function mobilePublishPath(data: any): string {
  const raw = data.mobilePublishResource;
  if (typeof raw === 'string') {
    return normalizeResourceSegment(raw);
  }
  return '';
}

export function resolveImageBlockWebUrl(block: AnyContentBlock): string {
  if (!isImageBlock(block)) return '';
  const data = block.data ?? {};
  const direct =
    typeof data.webSrc === 'string' ? safeMediaUrl(data.webSrc) : null;
  if (direct != null) {
    return direct;
  }
  const u = normalizeStorageUuid(data.webStorageUuid ?? null);
  if (u != null) {
    const base = publishApiBase();
    const resource = webPublishPath(data);
    if (resource.length === 0) {
      return '';
    }
    const pathSeg = encodeURIComponent(resource);
    const sameOriginPrefix = sameOriginStorageAssetsPrefix();
    return base.length > 0
      ? `${base}/assets/${u}/${pathSeg}`
      : `${sameOriginPrefix}${u}/${pathSeg}`;
  }
  return '';
}

export function resolveImageBlockMobileUrl(block: AnyContentBlock): string {
  if (!isImageBlock(block)) return '';
  const data = block.data ?? {};
  const direct =
    typeof data.mobileSrc === 'string' ? safeMediaUrl(data.mobileSrc) : null;
  if (direct != null) {
    return direct;
  }
  const u = normalizeStorageUuid(data.mobileStorageUuid ?? null);
  if (u != null) {
    const base = publishApiBase();
    const resource = mobilePublishPath(data);
    if (resource.length === 0) {
      return '';
    }
    const pathSeg = encodeURIComponent(resource);
    const sameOriginPrefix = sameOriginStorageAssetsPrefix();
    return base.length > 0
      ? `${base}/assets/${u}/${pathSeg}`
      : `${sameOriginPrefix}${u}/${pathSeg}`;
  }
  return '';
}
