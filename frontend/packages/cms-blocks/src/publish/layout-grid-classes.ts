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

/**
 * 레이아웃 자식 목록. 스튜디오 저장 형식은 columns{left,right},
 * 공개 변환 형식은 children(인터리브)이라 둘 다 읽는다.
 * children이 비어 있고 columns가 있으면 좌/우를 번갈아 배치한다.
 */
export function layoutChildren<T>(data: unknown): T[] {
  if (data == null || typeof data !== 'object') return [];
  const record = data as Record<string, unknown>;
  if (Array.isArray(record.children) && record.children.length > 0) {
    return record.children as T[];
  }
  const columns = record.columns;
  if (columns != null && typeof columns === 'object' && !Array.isArray(columns)) {
    const left = Array.isArray((columns as Record<string, unknown>).left)
      ? ((columns as Record<string, unknown>).left as T[])
      : [];
    const right = Array.isArray((columns as Record<string, unknown>).right)
      ? ((columns as Record<string, unknown>).right as T[])
      : [];
    const out: T[] = [];
    const max = Math.max(left.length, right.length);
    for (let i = 0; i < max; i += 1) {
      const l = left.at(i);
      const r = right.at(i);
      if (l !== undefined) out.push(l);
      if (r !== undefined) out.push(r);
    }
    return out;
  }
  return Array.isArray(record.children) ? (record.children as T[]) : [];
}
