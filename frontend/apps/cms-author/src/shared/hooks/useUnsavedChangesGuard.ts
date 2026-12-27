'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

import { confirmAction } from '@/shared/lib/confirm-action';

export const UNSAVED_CHANGES_MESSAGE =
  '저장하지 않은 변경 사항이 있습니다.\n이 페이지를 떠나면 입력한 내용이 사라집니다. 계속하시겠습니까?';

/**
 * 폼 이탈 경고.
 *
 * - 탭 닫기·새로고침·주소 직접 이동: `beforeunload`로 브라우저 기본 확인을 띄운다.
 * - 화면 안 내부 링크 클릭: 클릭을 가로채 공용 확인 모달을 띄우고,
 *   확인했을 때만 해당 경로로 이동한다. (Next App Router에는 라우트 변경 이벤트가 없다)
 *
 * `dirty`가 false면 아무것도 가로채지 않는다. 저장 성공 후에는 호출처가
 * 기준 스냅샷을 갱신해 `dirty`를 false로 만들어야 한다.
 */
export function useUnsavedChangesGuard(dirty: boolean): void {
  const router = useRouter();
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const confirmingRef = useRef(false);

  useEffect(() => {
    if (!dirty) {
      return;
    }
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      // 일부 브라우저는 returnValue 설정이 있어야 확인창을 띄운다.
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!dirtyRef.current || confirmingRef.current) {
        return;
      }
      if (
        e.defaultPrevented ||
        e.button !== 0 ||
        e.metaKey ||
        e.ctrlKey ||
        e.shiftKey ||
        e.altKey
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (anchor == null) {
        return;
      }
      const href = anchor.getAttribute('href') ?? '';
      // 내부 경로 이동만 가로챈다. 해시·새 창·다운로드·외부 링크는 그대로 둔다.
      if (
        !href.startsWith('/') ||
        href.startsWith('//') ||
        anchor.target === '_blank' ||
        anchor.hasAttribute('download')
      ) {
        return;
      }
      const destination = new URL(href, window.location.origin);
      if (
        destination.pathname === window.location.pathname &&
        destination.search === window.location.search
      ) {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      confirmingRef.current = true;
      void confirmAction(UNSAVED_CHANGES_MESSAGE)
        .then((ok) => {
          if (ok) {
            router.push(
              `${destination.pathname}${destination.search}${destination.hash}`,
            );
          }
        })
        .finally(() => {
          confirmingRef.current = false;
        });
    };
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [router]);
}

/**
 * 현재 폼 값을 기준 스냅샷과 비교해 변경 여부를 돌려준다.
 * 기준값이 아직 없으면(로딩 중) 변경 없음으로 본다.
 */
export function isFormDirty<T>(
  current: T,
  baseline: T | null | undefined,
): boolean {
  if (baseline == null) {
    return false;
  }
  return JSON.stringify(current) !== JSON.stringify(baseline);
}
