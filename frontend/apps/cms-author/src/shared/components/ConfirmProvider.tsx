'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { CircleCheck, Info, TriangleAlert, X } from 'lucide-react';

import { ModalShell } from '@/shared/components/ModalShell';
import { IconCheck, IconX } from '@/shared/components/ui-icons';
import { setAlertRequester, setConfirmRequester } from '@/shared/lib/confirm-action';

import { Button, cn } from '@sunset/ui';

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

  let iconTone = 'border-slate-200 bg-slate-50 text-slate-700';
  if (isConfirm) {
    iconTone = isDestructive
      ? 'border-red-200 bg-red-50 text-red-700'
      : 'border-orange-200 bg-orange-50 text-orange-700';
  }

  let Icon = Info;
  if (isConfirm) {
    Icon = isDestructive ? TriangleAlert : CircleCheck;
  }

  const confirmButtonClassName =
    isConfirm && isDestructive
      ? 'h-11 w-[10.5rem] rounded-xl bg-red-600 text-sm font-medium text-white hover:bg-red-700'
      : 'h-11 w-[10.5rem] rounded-xl bg-primary text-sm font-medium text-primary-foreground hover:brightness-110';

  return (
    <>
      {children}
      <ModalShell
        open={open}
        onClose={close}
        ariaLabelledBy="confirm-action-title"
        innerClassName="w-full max-w-[min(92vw,30rem)]"
      >
        <div className="relative overflow-hidden rounded-[28px] border border-slate-200/80 bg-white shadow-[0_22px_70px_rgba(15,23,42,0.22)]">
          {kind === 'confirm' ? (
            <button
              type="button"
              aria-label="닫기"
              onClick={close}
              className="absolute right-5 top-5 inline-flex h-9 w-9 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-5 w-5" />
            </button>
          ) : null}

          <div className="px-6 pb-6 pt-8">
            <div className="mx-auto flex w-full max-w-[28rem] flex-col items-center text-center">
              <div className={`inline-flex h-11 w-11 items-center justify-center rounded-full border ${iconTone}`}>
                <Icon className="h-5 w-5" aria-hidden />
              </div>
              <h3
                id="confirm-action-title"
                className={cn(
                  'mt-4 text-[22px] font-semibold leading-snug text-slate-900 break-keep',
                  // 닫기(X) 버튼이 오른쪽 상단에 떠 있으므로, 제목/본문에 동일한 여백을 줘서 시각적 기준선을 맞춘다.
                  kind === 'confirm' ? 'px-10' : 'px-6',
                )}
              >
                {titleLine}
              </h3>
              <p
                className={cn(
                  'mt-3 whitespace-pre-wrap break-keep text-sm leading-relaxed text-slate-600',
                  kind === 'confirm' ? 'px-10' : 'px-6',
                )}
              >
                {descriptionText}
              </p>

              <div className="mt-7 flex w-full items-center justify-center gap-3">
                {kind === 'confirm' ? (
                  <>
                    <Button
                      variant="outline"
                      onClick={close}
                      className="h-11 w-[10.5rem] rounded-xl border-slate-200 bg-white text-sm font-medium text-slate-800 hover:bg-slate-50"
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
                    className="h-11 min-w-[10.5rem] rounded-xl bg-primary px-8 text-sm font-medium text-primary-foreground hover:brightness-110"
                  >
                    <IconCheck />
                    확인
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      </ModalShell>
    </>
  );
}

