import type { StatsBaseFilterState } from '@/features/stats/content-usage/types';

function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseDateInput(value: string): Date | null {
  if (value.trim().length === 0) {
    return null;
  }
  const normalized = value.replace(' ', 'T');
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

export function toDateQuery(input: StatsBaseFilterState): Readonly<{ from: string; to: string }> {
  const today = new Date();
  const to = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const from = new Date(to);
  if (input.preset === 'last30d') {
    from.setDate(to.getDate() - 29);
  } else if (input.preset === 'thisMonth') {
    from.setDate(1);
  } else if (input.preset === 'last7d') {
    from.setDate(to.getDate() - 6);
  } else {
    const customFrom = parseDateInput(input.from);
    const customTo = parseDateInput(input.to);
    if (customFrom != null) {
      from.setTime(customFrom.getTime());
    }
    if (customTo != null) {
      to.setTime(customTo.getTime());
    }
  }
  return {
    from: toIsoDate(from),
    to: toIsoDate(to),
  };
}

