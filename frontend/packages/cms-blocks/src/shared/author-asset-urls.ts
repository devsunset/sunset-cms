/** Author 앱에서만 유효한 자산 렌디션 상대 경로(쿠키 인증 전제). */

export function studioAuthorOriginalUrl(assetId: number): string {
  return `/api/admin/assets/${assetId}/original`;
}

export function studioAuthorRenditionUrl(assetId: number, resource: string): string {
  return `/api/admin/assets/${assetId}/renditions/${encodeURIComponent(resource)}`;
}
