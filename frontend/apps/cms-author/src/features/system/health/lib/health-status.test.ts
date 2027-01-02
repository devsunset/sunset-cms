import { describe, expect, it } from 'vitest';

import { healthStatusClass, healthStatusLabel } from './health-status';

describe('health status labels', () => {
  it('모든 상태에 한국어 라벨과 스타일이 있다', () => {
    expect(healthStatusLabel('UP')).toBe('정상');
    expect(healthStatusLabel('DOWN')).toBe('장애');
    expect(healthStatusLabel('DISABLED')).toContain('선택 구성');
    for (const status of ['UP', 'DEGRADED', 'DOWN', 'DISABLED'] as const) {
      expect(healthStatusClass(status).length).toBeGreaterThan(0);
    }
  });
});
