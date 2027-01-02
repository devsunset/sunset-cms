'use client';

import type { ComponentType } from 'react';
import { BadgeCheck, CircleDot, Files, FileStack, GitBranch, ListTree, Loader2, Network, Shapes } from 'lucide-react';

type MiniCard = Readonly<{
  label: string;
  value: number | undefined;
}>;

const CARD_COLORS = ['#0969da', '#1f883d', '#bf8700', '#8250df', '#bc4c00', '#cf222e'];

const CARD_ICONS: ReadonlyArray<ComponentType<{ className?: string }>> = [
  Files, BadgeCheck, CircleDot, FileStack, Shapes, ListTree, GitBranch, Network,
];

export function DashboardOverviewMiniCards(
  props: Readonly<{
    cards: readonly MiniCard[];
    isLoading: boolean;
  }>,
) {
  if (props.isLoading && props.cards.every((c) => c.value == null)) {
    return (
      <div className="flex min-h-[96px] items-center justify-center rounded-lg border border-border bg-card p-4">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" aria-hidden />
      </div>
    );
  }

  return (
    <div className="grid gap-px overflow-hidden rounded-lg border border-border bg-border sm:grid-cols-2">
      {props.cards.map((c, i) => {
        const Icon = CARD_ICONS[i % CARD_ICONS.length];
        return (
          <div key={c.label} className="bg-card px-3 py-1.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-keep text-xs font-medium leading-snug text-muted-foreground">{c.label}</p>
                <p className="mt-0.5 text-lg font-semibold leading-none tabular-nums tracking-tight text-foreground">{c.value ?? 0}</p>
              </div>
              <div
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-white"
                style={{ backgroundColor: CARD_COLORS[i % CARD_COLORS.length] }}
              >
                <Icon className="h-4 w-4" aria-hidden />
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
