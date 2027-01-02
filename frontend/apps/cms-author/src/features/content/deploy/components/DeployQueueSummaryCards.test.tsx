import { describe, expect, it } from 'vitest';

import { DeployQueueSummaryCards } from './DeployQueueSummaryCards';

import { render, screen } from '@testing-library/react';

describe('DeployQueueSummaryCards SLA 배너', () => {
  it('기한 초과·임박 건수를 한눈에 보여준다', () => {
    render(
      <DeployQueueSummaryCards
        data={{
          total: 5,
          countByStatus: { IN_REVIEW: 3, DONE: 2 },
          slaOverdueCount: 2,
          slaDueSoonCount: 1,
        }}
        loading={false}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('결재 기한 초과 2건');
    expect(screen.getByRole('alert')).toHaveTextContent('결재 기한 임박 1건');
  });

  it('초과·임박이 없으면 배너를 숨긴다', () => {
    render(
      <DeployQueueSummaryCards
        data={{
          total: 1,
          countByStatus: { DONE: 1 },
          slaOverdueCount: 0,
          slaDueSoonCount: 0,
        }}
        loading={false}
      />,
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('집계하지 않은 경로(null)에서는 배너를 숨긴다', () => {
    render(
      <DeployQueueSummaryCards
        data={{
          total: 1,
          countByStatus: { IN_REVIEW: 1 },
          slaOverdueCount: null,
          slaDueSoonCount: null,
        }}
        loading={false}
      />,
    );
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
