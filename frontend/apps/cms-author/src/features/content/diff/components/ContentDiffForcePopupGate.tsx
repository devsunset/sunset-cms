'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

import {
  CONTENT_DIFF_POPUP_FEATURES,
  contentDiffPopupWindowName,
  getContentDiffUrl,
} from '@/features/content/content/lib/content-review-windows';

/**
 * Diff URL은 버튼 등에서 `window.open`으로만 열도록 한다.
 * 같은 탭으로 직접 진입(주소창·북마크) 시 새 창으로 띄우고 이 탭은 작성 목록으로 돌린다.
 * `window.open()`으로 연 팝업에서는 `window.opener`가 있어 그대로 둔다.
 */
export function ContentDiffForcePopupGate({ contentId }: Readonly<{ contentId: number }>) {
  const router = useRouter();
  const bounceOnce = useRef(false);

  useEffect(() => {
    if (bounceOnce.current) {
      return;
    }
    if (contentId < 1) {
      return;
    }
    const w = globalThis.window;

    /** 스튜디오 등에서 `open()`으로 연 창만 Diff를 표시 */
    if (w.opener == null) {
      bounceOnce.current = true;

      const url = getContentDiffUrl(contentId);
      const popup = w.open(url, contentDiffPopupWindowName(contentId), CONTENT_DIFF_POPUP_FEATURES);
      if (popup == null) {
        bounceOnce.current = false;
      } else {
        router.replace('/admin/content/contents');
      }
    }
  }, [contentId, router]);

  return null;
}
