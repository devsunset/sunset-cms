/** 결재·목록 등에서 콘텐츠 미리보기/Diff를 새 창으로 연다(세션 쿠키 공유). */

const REVISION_PREVIEW_FEATURES =
  'popup=yes,width=1360,height=900,menubar=no,toolbar=no,location=no,status=no,scrollbars=yes,resizable=yes';

/**
 * 작업 리비전 기준 미리보기.
 * slug 기반(`/preview/revision/{slug}`)은 동일 slug가 여러 콘텐츠에 존재할 수 있어(노드 범위 등) 오동작할 수 있다.
 * Author 내부 도구에서는 항상 contentId 기준(`/preview/revision-master/{id}`)으로 연다.
 */
export function getContentRevisionPreviewPath(
  contentId: number,
  _slug: string | null | undefined,
): string {
  return `/admin/content/contents/preview/revision-master/${contentId}`;
}

/** 브라우저에서 현재 Author 앱 origin 기준 절대 URL(표시용). 서버에서는 pathname만 반환. */
export function toAbsoluteAuthorAppUrl(pathname: string): string {
  if (globalThis.window === undefined) {
    return pathname;
  }
  const p = pathname.startsWith('/') ? pathname : `/${pathname}`;
  return `${globalThis.window.location.origin}${p}`;
}

/**
 * 작성 화면과 동일: 작업 리비전 기준 미리보기(`/admin/content/contents/preview/revision/...`).
 */
export function openContentRevisionPreviewInWindow(
  contentId: number,
  slug: string | null | undefined,
): void {
  const previewUrl = getContentRevisionPreviewPath(contentId, slug);
  globalThis.open(
    previewUrl,
    `content-preview-revision-${contentId}`,
    REVISION_PREVIEW_FEATURES,
  );
}

/**
 * 마스터(live) 미리보기.
 * slug 기반(`/preview/live/{slug}`)은 동일 slug가 여러 콘텐츠에 존재할 수 있어(노드 범위 등) 오동작할 수 있다.
 * Author 내부 도구에서는 항상 contentId 기준(`/preview/live-master/{id}`)으로 연다.
 */
export function openContentLivePreviewInWindow(
  contentId: number,
  _slug: string | null | undefined,
): void {
  const previewUrl = `/admin/content/contents/preview/live-master/${contentId}`;
  globalThis.open(
    previewUrl,
    `content-preview-live-${contentId}`,
    REVISION_PREVIEW_FEATURES,
  );
}

/** Diff 창 특성(스튜디오·결재 화면과 동일). */
export const CONTENT_DIFF_POPUP_FEATURES =
  'popup=yes,width=1280,height=900,menubar=no,toolbar=no,location=no,status=no,scrollbars=yes,resizable=yes';

export function contentDiffPopupWindowName(contentId: number): string {
  return `content-diff-${contentId}`;
}

export function getContentDiffUrl(contentId: number): string {
  return `/admin/content/diff/contents/${contentId}`;
}

/** 스튜디오·승인 대기 등에서 Diff를 새 창으로 연다. */
export function openContentDiffInWindow(contentId: number): void {
  const popup = globalThis.open(
    getContentDiffUrl(contentId),
    contentDiffPopupWindowName(contentId),
    CONTENT_DIFF_POPUP_FEATURES,
  );
  popup?.focus();
}
