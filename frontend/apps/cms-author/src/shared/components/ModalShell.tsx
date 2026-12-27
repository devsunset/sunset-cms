'use client';

import { type ReactNode, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@sunset/ui';

type ModalShellProps = Readonly<{
  open: boolean;
  onClose: () => void;
  children: ReactNode;
  /** Extra classes on the native `<dialog>` (portal root). */
  dialogClassName?: string;
  /** Classes on the inner content wrapper. */
  innerClassName?: string;
  /** Optional `id` of the visible title element for `aria-labelledby`. */
  ariaLabelledBy?: string;
}>;

/**
 * Full-viewport modal: portals to `document.body`, uses `showModal()` (top layer),
 * z-index above app chrome (e.g. sticky header), backdrop click + Escape → `onClose`.
 *
 * `open === false`일 때는 `<dialog>`를 DOM에 두지 않는다. 닫힌 상태에서도 `flex` 등 유틸 클래스가
 * UA 기본 `display:none`을 덮어써 본문이 보이는 문제를 막는다.
 *
 * 백드롭 닫기는 `<dialog>`에 등록한 `click` 리스너에서 `target === currentTarget`일 때만 처리합니다.
 */
export function ModalShell({
  open,
  onClose,
  children,
  dialogClassName = '',
  innerClassName = '',
  ariaLabelledBy,
}: ModalShellProps) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted || !open) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    globalThis.addEventListener('keydown', onKeyDown);
    return () => globalThis.removeEventListener('keydown', onKeyDown);
  }, [mounted, open, onClose]);

  if (!mounted || !open) {
    return null;
  }

  return createPortal(
    <dialog
      open
      className={cn(
        'fixed inset-0 z-[100] m-0 min-h-[100dvh] min-h-screen w-full max-w-none border-0 bg-transparent p-0',
        dialogClassName,
      )}
      aria-labelledby={ariaLabelledBy}
      aria-modal="true"
    >
      <div className="relative flex min-h-[100dvh] min-h-screen w-full items-center justify-center p-4">
        <button
          type="button"
          aria-hidden="true"
          tabIndex={-1}
          className="absolute inset-0 bg-[hsl(var(--sunset-ink)/0.62)] backdrop-blur-[2px]"
          onClick={onClose}
        />
        <div className={cn('relative', innerClassName)}>{children}</div>
      </div>
    </dialog>,
    document.body,
  );
}
