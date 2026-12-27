/**
 * 콘텐츠 목록의 `siteNodePath` + `slug`로 공개 경로 접두를 만든다.
 * 콘텐츠 작성 화면의 경로 미리보기와 동일한 규칙(ContentForm.buildSlugPreview).
 */
export function buildPublicContentPathPreview(
  siteNodePath: string | null | undefined,
  slug: string | null | undefined,
): string {
  const segment = (slug ?? '').trim();
  const parentRaw = (siteNodePath ?? '').trim();
  const parent = parentRaw.startsWith('/') ? parentRaw.slice(1) : parentRaw;
  const normalizedParent = parent;
  if (segment.length === 0) {
    return normalizedParent.length > 0 ? `/${normalizedParent}/` : '/';
  }
  if (normalizedParent.length === 0) {
    return `/${segment}`;
  }
  return `/${normalizedParent}/${segment}`;
}
