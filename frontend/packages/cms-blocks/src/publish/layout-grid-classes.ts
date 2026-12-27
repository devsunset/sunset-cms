export type ValidatedLayoutGap = 'none' | 'sm' | 'md' | 'lg';
export type ValidatedLayoutRatio = '1:1' | '1:2' | '2:1';

export function normalizeLayoutGap(raw: unknown): ValidatedLayoutGap {
  if (raw === 'none' || raw === 'sm' || raw === 'md' || raw === 'lg') {
    return raw;
  }
  return 'md';
}

export function normalizeLayoutRatio(raw: unknown): ValidatedLayoutRatio {
  if (raw === '1:1' || raw === '1:2' || raw === '2:1') {
    return raw;
  }
  return '1:1';
}

export function classNameForLayoutGap(gap: ValidatedLayoutGap): string {
  switch (gap) {
    case 'none':
      return 'gap-0';
    case 'sm':
      return 'gap-2';
    case 'md':
      return 'gap-4';
    case 'lg':
      return 'gap-6';
    default: {
      const _exhaustive: never = gap;
      return _exhaustive;
    }
  }
}

export function classNameForLayoutRatio(ratio: ValidatedLayoutRatio): string {
  switch (ratio) {
    case '1:1':
      return 'grid-cols-1 md:grid-cols-2';
    case '1:2':
      return 'grid-cols-1 md:grid-cols-[1fr_2fr]';
    case '2:1':
      return 'grid-cols-1 md:grid-cols-[2fr_1fr]';
    default: {
      const _exhaustive: never = ratio;
      return _exhaustive;
    }
  }
}
