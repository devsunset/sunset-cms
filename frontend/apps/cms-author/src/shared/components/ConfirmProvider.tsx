'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react';

import { ModalShell } from '@/shared/components/ModalShell';
import { IconCheck, IconX } from '@/shared/components/ui-icons';
import { setAlertRequester, setConfirmRequester } from '@/shared/lib/confirm-action';

import { Button } from '@sunset/ui';

type DialogKind = 'confirm' | 'alert';

export function ConfirmProvider({ children }: Readonly<{ children: React.ReactNode }>) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<DialogKind>('confirm');
  const kindRef = useRef<DialogKind>('confirm');
  const [message, setMessage] = useState('');
  const resolverRef = useRef<((v: boolean) => void) | null>(null);
  const alertResolverRef = useRef<(() => void) | null>(null);

  /** 새 요청이 오면 이전 요청을 취소로 settle한다 (pending 영구 대기 방지). */
  const settlePrevious = useCallback(() => {
    const r = resolverRef.current;
    resolverRef.current = null;
    r?.(false);
    const a = alertResolverRef.current;
    alertResolverRef.current = null;
    a?.();
  }, []);

  const requestConfirm = useCallback((m: string) => {
    settlePrevious();
    kindRef.current = 'confirm';
    setKind('confirm');
    setMessage(m);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, [settlePrevious]);

  const requestAlert = useCallback((m: string) => {
    settlePrevious();
    kindRef.current = 'alert';
    setKind('alert');
    setMessage(m);
    setOpen(true);
    return new Promise<void>((resolve) => {
      alertResolverRef.current = resolve;
    });
  }, [settlePrevious]);

  useEffect(() => {
    setConfirmRequester(requestConfirm);
    setAlertRequester(requestAlert);
    return () => {
      setConfirmRequester(null);
      setAlertRequester(null);
      settlePrevious();
    };
  }, [requestAlert, requestConfirm, settlePrevious]);

  const close = useCallback(() => {
    setOpen(false);
    if (kindRef.current === 'alert') {
      const a = alertResolverRef.current;
      alertResolverRef.current = null;
      a?.();
      return;
    }
    const r = resolverRef.current;
    resolverRef.current = null;
    r?.(false);
  }, []);

  const confirm = useCallback(() => {
    setOpen(false);
    if (kindRef.current === 'alert') {
      const a = alertResolverRef.current;
      alertResolverRef.current = null;
      a?.();
      return;
    }
    const r = resolverRef.current;
    resolverRef.current = null;
    r?.(true);
  }, []);

  const messageLines = message
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const titleLine = messageLines[0] ?? '작업을 진행하시겠습니까?';
  const descriptionLines = messageLines.slice(1);
  const descriptionText = descriptionLines.length > 0
    ? descriptionLines.join('\n')
    : '이 작업은 즉시 적용됩니다.';

  const fullText = `${titleLine}\n${descriptionText}`.toLowerCase();
  const isDestructive =
    kind === 'confirm' &&
    ['거절', '삭제', '제거', '해지', '중지', '차단', '파기', '철회', '탈퇴', '되돌릴 수 없', '복구할 수 없', 'irreversible']
      .some((k) => fullText.includes(k));

  const isConfirm = kind === 'confirm';

  let iconTone = 'border-border bg-muted text-muted-foreground';
  if (isConfirm) {
    iconTone = isDestructive
      ? 'border-border bg-muted text-destructive'
      : 'border-border bg-muted text-foreground';
  }

  let Icon = Info;
  if (isConfirm) {
    Icon = isDestructive ? TriangleAlert : CircleCheck;
  }

  const confirmButtonClassName =
    isConfirm && isDestructive
      ? 'h-9 min-w-24 rounded-md bg-destructive px-4 text-[13px] font-medium text-white hover:bg-destructive/90'
      : 'h-9 min-w-24 rounded-md bg-primary px-4 text-[13px] font-medium text-primary-foreground hover:bg-primary/90';

  return (
    <>
      {children}
      <ModalShell
        open={open}
        onClose={close}
        ariaLabelledBy="confirm-action-title"
        innerClassName="w-full max-w-[min(92vw,26rem)]"
      >
        <div className="relative overflow-hidden rounded-lg border border-border bg-card shadow-lg">
          {kind === 'confirm' ? (
            <button
              type="button"
              aria-label="닫기"
              onClick={close}
              className="absolute right-3 top-3 inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          ) : null}

          <div className="px-5 pb-5 pt-5">
            <div className="flex w-full items-start gap-3">
              <div className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border ${iconTone}`}>
                <Icon className="h-[18px] w-[18px]" aria-hidden />
              </div>
              <div className="min-w-0 flex-1 pr-6">
                <h3
                  id="confirm-action-title"
                  className="text-sm font-semibold leading-snug text-foreground break-keep"
                >
                  {titleLine}
                </h3>
                <p className="mt-1.5 whitespace-pre-wrap break-keep text-[13px] leading-relaxed text-muted-foreground">
                  {descriptionText}
                </p>
              </div>
            </div>
            <div className="mt-5 flex w-full items-center justify-end gap-2 border-t border-border pt-4">
                {kind === 'confirm' ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={close}
                      className="h-9 min-w-24 rounded-md px-4 text-[13px] font-medium"
                    >
                      <IconX />
                      취소
                    </Button>
                    <Button
                      onClick={confirm}
                      className={confirmButtonClassName}
                    >
                      <IconCheck />
                      확인
                    </Button>
                  </>
                ) : (
                  <Button
                    onClick={confirm}
                    className="h-9 min-w-24 rounded-md bg-primary px-4 text-[13px] font-medium text-primary-foreground hover:bg-primary/90"
                  >
                    <IconCheck />
                    확인
                  </Button>
                )}
            </div>
          </div>
        </div>
      </ModalShell>
    </>
  );
}

