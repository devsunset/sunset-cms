import { describe, expect, it } from 'vitest';

import { layoutColumns } from './layout-grid-classes';

describe('layoutColumns', () => {
  it('좌·우 개수가 달라도 열을 유지한다', () => {
    const columns = layoutColumns({
      columns: { left: [{ id: 'l1' }], right: [{ id: 'r1' }, { id: 'r2' }] },
    });
    expect(columns.left.map((b: any) => b.id)).toEqual(['l1']);
    expect(columns.right.map((b: any) => b.id)).toEqual(['r1', 'r2']);
  });

  it('children 인터리브 형식은 짝수·홀수로 열을 되돌린다', () => {
    const columns = layoutColumns({
      children: [{ id: 'l1' }, { id: 'r1' }, { id: 'r2' }],
    });
    // 인터리브 저장에서는 세 번째가 왼쪽 열 두 번째였다.
    expect(columns.left.map((b: any) => b.id)).toEqual(['l1', 'r2']);
    expect(columns.right.map((b: any) => b.id)).toEqual(['r1']);
  });
});
