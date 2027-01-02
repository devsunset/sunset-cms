'use client';

import { useState } from 'react';

import type { UseContentLockResult } from '@/features/content/content/hooks/useContentLock';
import { lockHolderLabel } from '@/features/content/content/lib/content-lock';
import { confirmAction } from '@/shared/lib/confirm-action';

import { Button, formatDateTimeDisplay } from '@sunset/ui';

/**
 * 편집 잠금 배너. 본인 보유 시에는 표시하지 않고, 다른 사용자 보유·다른 창
 * 보유·상태 확인 실패일 때만 사유와 다음 행동(다시 확인·강제 해제)을 보여준다.
 */
export function ContentLockBanner({
  lockState,
  canForceRelease,
}: Readonly<{
  lockState: UseContentLockResult;
  canForceRelease: boolean;
}>) {
  const { state, lock, errorMessage, reacquire, forceReleaseAndAcquire } = lockState;
  const [busy, setBusy] = useState(false);

  if (state === 'owned' || state === 'acquiring') {
    return null;
  }

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } finally {
      setBusy(false);
    }
  };

  const onForceRelease = async () => {
    const holder = lockHolderLabel(lock);
    const ok = await confirmAction(
      `${holder}님의 편집 잠금을 강제 해제하고 이 창에서 편집하시겠습니까?\n` +
        '상대방의 미저장 편집 내용은 저장할 수 없게 됩니다.',
    );
    if (!ok) return;
    await run(forceReleaseAndAcquire);
  };

  let message = errorMessage ?? '편집 잠금 상태를 확인하지 못했습니다.';
  if (state === 'locked-by-other') {
    const since =
      lock?.acquiredAt == null
        ? ''
        : ` (편집 시작 ${formatDateTimeDisplay(lock.acquiredAt)})`;
    message =
      `${lockHolderLabel(lock)}님이 편집 중입니다. ` +
      `잠금이 해제될 때까지 읽기 전용이며 저장할 수 없습니다.${since}`;
  } else if (state === 'lost-to-other-window') {
    message =
      '같은 계정의 다른 창에서 이 콘텐츠를 편집 중입니다. 이 창에서는 저장할 수 없습니다.';
  }

  return (
    <div
      role="alert"
      className="mx-4 mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
    >
      <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-amber-500" />
      <p className="min-w-0 flex-1 font-medium">{message}</p>
      {state === 'lost-to-other-window' ? (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={busy}
          onClick={() => void run(reacquire)}
        >
          이 창에서 이어서 편집
        </Button>
      ) : null}
      {state === 'lost-to-other-window' ? null : (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="shrink-0"
          disabled={busy}
          onClick={() => void run(reacquire)}
        >
          잠금 상태 다시 확인
        </Button>
      )}
      {state === 'locked-by-other' && canForceRelease ? (
        <Button
          type="button"
          variant="destructive"
          size="sm"
          className="shrink-0"
          disabled={busy}
          onClick={() => void onForceRelease()}
        >
          강제 해제하고 편집
        </Button>
      ) : null}
    </div>
  );
}
