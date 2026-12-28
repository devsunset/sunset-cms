'use client';

import type { ComponentType } from 'react';
import { BadgeCheck, CircleDot, Files, FileStack, GitBranch, ListTree, Loader2, Network, Shapes } from 'lucide-react';

type MiniCard = Readonly<{
  label: string;
  value: number | undefined;
}>;

type CardTone = Readonly<{
  border: string;
  iconBg: string;
  iconFg: string;
  icon: ComponentType<{ className?: string }>;
}>;

const CARD_TONES: readonly CardTone[] = [
  { border: 'border-amber-200', iconBg: 'bg-amber-100', iconFg: 'text-amber-700', icon: Files },
  { border: 'border-cyan-200', iconBg: 'bg-cyan-100', iconFg: 'text-cyan-700', icon: BadgeCheck },
  { border: 'border-violet-200', iconBg: 'bg-violet-100', iconFg: 'text-violet-700', icon: CircleDot },
  { border: 'border-emerald-200', iconBg: 'bg-emerald-100', iconFg: 'text-emerald-700', icon: FileStack },
  { border: 'border-blue-200', iconBg: 'bg-blue-100', iconFg: 'text-blue-700', icon: Shapes },
  { border: 'border-orange-200', iconBg: 'bg-orange-100', iconFg: 'text-orange-700', icon: ListTree },
  { border: 'border-slate-200', iconBg: 'bg-slate-200', iconFg: 'text-slate-700', icon: GitBranch },
  { border: 'border-green-200', iconBg: 'bg-green-100', iconFg: 'text-green-700', icon: Network },
];

export function DashboardOverviewMiniCards(
  props: Readonly<{
    cards: readonly MiniCard[];
    isLoading: boolean;
  }>,
) {
  if (props.isLoading && props.cards.every((c) => c.value == null)) {
    return (
      <div className="flex min-h-[96px] items-center justify-center rounded-lg border border-slate-200 bg-white p-4 shadow-sm">
        <Loader2 className="h-8 w-8 animate-spin text-slate-400" aria-hidden />
      </div>
    );
  }

  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {props.cards.map((c, i) => {
        const tone = CARD_TONES[i % CARD_TONES.length];
        const Icon = tone.icon;
        return (
          <div key={c.label} className={`rounded-lg border bg-white px-3 py-2 shadow-sm ${tone.border}`}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-keep text-[12px] font-semibold leading-snug text-slate-600">{c.label}</p>
                <p className="mt-1 text-xl font-bold leading-none tabular-nums text-slate-900">{c.value ?? 0}</p>
              </div>
              <div className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${tone.iconBg}`}>
                <Icon className={`h-4 w-4 ${tone.iconFg}`} aria-hidden />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
