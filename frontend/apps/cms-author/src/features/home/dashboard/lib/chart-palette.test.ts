import { describe, expect, it } from 'vitest';

import { chartColorAt } from './chart-palette';

describe('chartColorAt', () => {
  it('인접 항목이 서로 구분되는 색을 받는다', () => {
    const colors = Array.from({ length: 10 }, (_, i) => chartColorAt(i));
    expect(new Set(colors).size).toBe(10);
    // 단색 검정·그레이 단계로 되돌아가지 않는다.
    expect(colors).not.toContain('#18181B');
    expect(colors).not.toContain('#52525B');
  });

  it('범위를 벗어난 인덱스도 팔레트 안으로 감싼다', () => {
    expect(chartColorAt(10)).toBe(chartColorAt(0));
    expect(chartColorAt(-1)).toBe(chartColorAt(9));
  });
});
