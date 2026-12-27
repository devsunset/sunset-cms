import { isRecord } from '../../shared/guards';
import type { LayoutRowData, StudioBlock } from '../../types';

const DEFAULT_RATIO = '1:1' as const;
const DEFAULT_GAP = 'md' as const;

/** registry 초기화 전까지는 자식 파싱 불가 — registry에서 `setParseStudioBlockChild`로 연결 */
let parseChildImpl: (raw: unknown) => StudioBlock | null = () => null;

export function setParseStudioBlockChild(fn: (raw: unknown) => StudioBlock | null): void {
  parseChildImpl = fn;
}

function parseChildrenArray(
  raw: unknown,
  parseChild: (raw: unknown) => StudioBlock | null,
): StudioBlock[] {
  if (!Array.isArray(raw)) return [];
  const out: StudioBlock[] = [];
  for (const item of raw) {
    const parsed = parseChild(item);
    if (parsed != null) {
      out.push(parsed);
    }
  }
  return out;
}

function parseColumns(
  input: Record<string, unknown>,
  parseChild: (raw: unknown) => StudioBlock | null,
): LayoutRowData['columns'] {
  const columnsRaw = input.columns;
  if (isRecord(columnsRaw)) {
    const left = parseChildrenArray(columnsRaw.left, parseChild);
    const right = parseChildrenArray(columnsRaw.right, parseChild);
    return { left, right };
  }

  // legacy: { children: StudioBlock[] } → left/right 번갈아 배치
  const legacyChildren = parseChildrenArray(input.children, parseChild);
  const left: StudioBlock[] = [];
  const right: StudioBlock[] = [];
  for (let i = 0; i < legacyChildren.length; i += 1) {
    const item = legacyChildren.at(i);
    if (item === undefined) {
      continue;
    }
    if (i % 2 === 0) left.push(item);
    else right.push(item);
  }
  return { left, right };
}

/**
 * BlockDefinition.parseData / 모달 draft 병합용 (자식은 registry의 parseSerializedBlock으로 파싱)
 */
export function parseLayoutRowDataForDefinition(input: unknown): LayoutRowData {
  return parseLayoutRowData(input, parseChildImpl);
}

/**
 * 레이아웃 row의 data 파싱. 자식 블록은 `parseChild`로 재귀 파싱한다.
 */
export function parseLayoutRowData(
  input: unknown,
  parseChild: (raw: unknown) => StudioBlock | null,
): LayoutRowData {
  if (!isRecord(input)) {
    return { ratio: DEFAULT_RATIO, gap: DEFAULT_GAP, columns: { left: [], right: [] } };
  }
  const ratioRaw = input.ratio;
  const ratio =
    ratioRaw === '1:1' || ratioRaw === '1:2' || ratioRaw === '2:1' ? ratioRaw : DEFAULT_RATIO;
  const gapRaw = input.gap;
  const gap =
    gapRaw === 'none' || gapRaw === 'sm' || gapRaw === 'md' || gapRaw === 'lg' ? gapRaw : DEFAULT_GAP;
  const columns = parseColumns(input, parseChild);
  return { ratio, gap, columns };
}
