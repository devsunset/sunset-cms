import { describe, expect, it } from 'vitest';

import { computeDisplayRange, descendingListNo } from './pagination';

describe('computeDisplayRange', () => {
  it('총건수 기준으로 표시 범위를 계산한다', () => {
    expect(computeDisplayRange(0, 10, 24)).toEqual({ from: 1, to: 10 });
    expect(computeDisplayRange(2, 10, 24)).toEqual({ from: 21, to: 24 });
    expect(computeDisplayRange(0, 10, 0)).toEqual({ from: 0, to: 0 });
  });

  it('실제 행 수가 페이지 크기보다 적으면 행 수와 일치시킨다', () => {
    // 총 24건·페이지당 10개인데 실제 8행만 렌더된 경우 문구는 1–8이어야 한다.
    expect(computeDisplayRange(0, 10, 24, 8)).toEqual({ from: 1, to: 8 });
    expect(computeDisplayRange(0, 10, 24, 0)).toEqual({ from: 0, to: 0 });
  });
});

describe('descendingListNo', () => {
  it('최신 행이 총건수부터 감소한다 (백엔드 listNo와 동일 규칙)', () => {
    expect(descendingListNo(24, 0, 10, 0)).toBe(24);
    expect(descendingListNo(24, 0, 10, 7)).toBe(17);
    expect(descendingListNo(24, 2, 10, 3)).toBe(1);
    expect(descendingListNo(0, 0, 10, 0)).toBeNull();
  });
});
