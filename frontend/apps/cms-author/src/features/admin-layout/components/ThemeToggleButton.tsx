'use client';

import { useEffect, useRef, useState } from 'react';

import { useToast } from '@/shared/components/toast/ToastProvider';
import { IconCheck } from '@/shared/components/UiIcons';
import { saveSkin } from '@/shared/lib/skin-preference';
import {
  type AdminSkin,
  applySkin,
  currentSkin,
  onSkinChange,
  SKIN_OPTIONS,
} from '@/shared/lib/theme';

import { cn } from '@sunset/ui';

/** 스킨별 아이콘: 현재 스킨을 아이콘으로 보여주고, 메뉴에서 바꾼다. */
function SkinIcon({ skin }: Readonly<{ skin: AdminSkin }>) {
  const cls = 'h-4 w-4 shrink-0';
  if (skin === 'dark') {
    return (
      <svg
        className={cls}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"
        />
      </svg>
    );
  }
  if (skin === 'sunset') {
    return (
      <svg
        className={cls}
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M6 18a6 6 0 0 1 12 0"
        />
        <path
          strokeLinecap="round"
          d="M2 18h20M4 22h16M12 6V3M5.6 8.6 3.8 6.8M18.4 8.6l1.8-1.8"
        />
      </svg>
    );
  }
  return (
    <svg
      className={cls}
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden
    >
      <circle cx="12" cy="12" r="4" />
      <path
        strokeLinecap="round"
        d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"
      />
    </svg>
  );
}

/**
 * 헤더 스킨 메뉴: 다크/라이트/선셋 3종을 현재 선택 체크와 함께 보여준다.
 * 고르면 즉시 전체 화면에 반영되고 계정에 저장돼 재로그인해도 유지된다
 * (개인 설정의 스킨 선택과 같은 저장 경로). 저장 실패 시 이전 스킨으로 되돌린다.
 */
export function ThemeToggleButton() {
  const { push: toast } = useToast();
  const [skin, setSkin] = useState<AdminSkin>(() =>
    typeof document === 'undefined' ? 'light' : currentSkin(),
  );
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 초기 스크립트/계정 저장값이 이미 붙인 스킨을 읽고, 이후 비동기 적용
    // (applySavedSkin·개인 설정 변경)도 구독해 아이콘이 실제 스킨을 따라간다.
    setSkin(currentSkin());
    return onSkinChange(setSkin);
  }, []);

  useEffect(() => {
    if (!open) {
      return;
    }
    setSkin(currentSkin());
    const onDoc = (e: MouseEvent) => {
      const el = wrapRef.current;
      if (el != null && e.target instanceof Node && !el.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const currentLabel =
    SKIN_OPTIONS.find((option) => option.value === skin)?.label ?? '라이트';

  const onSelect = async (next: AdminSkin) => {
    setOpen(false);
    if (next === skin || saving) {
      return;
    }
    const previous = skin;
    setSkin(next);
    applySkin(next);
    setSaving(true);
    try {
      const saved = await saveSkin(next);
      applySkin(saved);
      setSkin(saved);
    } catch (err) {
      applySkin(previous);
      setSkin(previous);
      toast({
        title: '스킨 저장 실패',
        description:
          err instanceof Error ? err.message : '스킨을 저장하지 못했습니다.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative" ref={wrapRef}>
      <button
        type="button"
        className="text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring/40 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md transition-colors focus-visible:ring-2 focus-visible:outline-none"
        aria-label={`스킨: ${currentLabel}. 스킨 변경`}
        aria-expanded={open}
        aria-haspopup="menu"
        title={`스킨: ${currentLabel}`}
        onClick={() => setOpen((o) => !o)}
      >
        <SkinIcon skin={skin} />
      </button>
      {open ? (
        <div
          className="border-border bg-popover absolute top-[calc(100%+0.375rem)] right-0 z-50 w-52 rounded-md border p-1 shadow-md"
          role="menu"
          aria-label="스킨 선택"
        >
          <p className="text-muted-foreground px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-[0.08em] uppercase">
            스킨
          </p>
          {SKIN_OPTIONS.map((option) => {
            const selected = option.value === skin;
            return (
              <button
                key={option.value}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                disabled={saving}
                className={cn(
                  'hover:bg-accent flex w-full items-center gap-2.5 rounded px-2.5 py-1.5 text-left text-[13px] transition-colors disabled:opacity-60',
                  selected
                    ? 'text-foreground font-medium'
                    : 'text-muted-foreground',
                )}
                onClick={() => void onSelect(option.value)}
              >
                <SkinIcon skin={option.value} />
                <span className="min-w-0 flex-1">
                  <span className="block leading-tight">{option.label}</span>
                  <span className="text-muted-foreground block truncate text-xs font-normal">
                    {option.description}
                  </span>
                </span>
                {selected ? (
                  <IconCheck
                    className="text-foreground h-4 w-4 shrink-0"
                    aria-hidden
                  />
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
