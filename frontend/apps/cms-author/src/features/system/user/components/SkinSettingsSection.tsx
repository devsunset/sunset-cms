'use client';

import { useEffect, useState } from 'react';

import { useToast } from '@/shared/components/toast/ToastProvider';
import { saveSkin } from '@/shared/lib/skin-preference';
import {
  type AdminSkin,
  applySkin,
  currentSkin,
  SKIN_OPTIONS,
} from '@/shared/lib/theme';

import { cn } from '@sunset/ui';

/** 스킨 미리보기 색(레일/작업 영역/표면). 실제 토큰과 같은 값으로 맞춘다. */
// 실제 토큰(--admin-rail/--admin-workspace/--admin-surface)과 같은 값.
const SKIN_PREVIEW: Record<AdminSkin, { rail: string; workspace: string; surface: string }> = {
  light: { rail: '#141A21', workspace: '#F6F8FA', surface: '#FFFFFF' },
  dark: { rail: '#010409', workspace: '#0D1117', surface: '#161B22' },
  sunset: { rail: '#201812', workspace: '#F5EFE3', surface: '#FDFBF6' },
};

/**
 * 개인 설정: 관리자 스킨 선택.
 * 고르는 즉시 전체 화면에 반영되고 계정에 저장돼 재로그인해도 유지된다.
 * 저장에 실패하면 이전 스킨으로 되돌린다.
 */
export function SkinSettingsSection() {
  const { push: toast } = useToast();
  const [skin, setSkin] = useState<AdminSkin>('light');
  const [saving, setSaving] = useState<AdminSkin | null>(null);

  useEffect(() => {
    setSkin(currentSkin());
  }, []);

  const onSelect = async (next: AdminSkin) => {
    if (next === skin || saving != null) {
      return;
    }
    const previous = skin;
    setSkin(next);
    applySkin(next);
    setSaving(next);
    try {
      const saved = await saveSkin(next);
      applySkin(saved);
      setSkin(saved);
      toast({
        title: '스킨을 저장했습니다.',
        description: '다음 로그인에도 같은 스킨으로 표시됩니다.',
        variant: 'success',
      });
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
      setSaving(null);
    }
  };

  return (
    <section
      aria-labelledby="skin-settings-title"
      className="rounded-lg border border-border bg-card p-4"
    >
      <h2 id="skin-settings-title" className="text-sm font-semibold text-foreground">
        관리자 스킨
      </h2>
      <p className="mt-1 text-[13px] text-muted-foreground">
        선택하면 전체 화면에 바로 반영되고 내 계정에 저장됩니다.
      </p>
      <div className="mt-3 grid grid-cols-1 gap-2 min-[480px]:grid-cols-3" role="radiogroup" aria-label="관리자 스킨">
        {SKIN_OPTIONS.map((option) => {
          const preview = SKIN_PREVIEW[option.value];
          const selected = skin === option.value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={saving != null}
              onClick={() => void onSelect(option.value)}
              className={cn(
                'rounded-md border p-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/40 disabled:opacity-60',
                selected
                  ? 'border-foreground ring-1 ring-foreground'
                  : 'border-border hover:border-muted-foreground/50',
              )}
            >
              <span
                aria-hidden
                className="flex h-12 overflow-hidden rounded border border-border"
                style={{ backgroundColor: preview.workspace }}
              >
                <span className="w-2.5 shrink-0" style={{ backgroundColor: preview.rail }} />
                <span className="flex flex-1 flex-col gap-1 p-1.5">
                  <span className="h-2 w-3/4 rounded-sm" style={{ backgroundColor: preview.surface }} />
                  <span className="h-2 w-1/2 rounded-sm" style={{ backgroundColor: preview.surface }} />
                </span>
              </span>
              <span className="mt-2 flex items-center gap-1.5 text-[13px] font-medium text-foreground">
                <span
                  aria-hidden
                  className={cn(
                    'h-1.5 w-1.5 rounded-full',
                    selected ? 'bg-[hsl(var(--admin-indicator))]' : 'bg-muted-foreground/40',
                  )}
                />
                {option.label}
                {saving === option.value ? (
                  <span className="text-xs text-muted-foreground">저장 중…</span>
                ) : null}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {option.description}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
