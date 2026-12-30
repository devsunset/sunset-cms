import { describe, expect, it } from 'vitest';

import type { ContentRevisionResponse } from '@/features/content/types/types/content';

import {
  diffRevisionFields,
  findScheduledRevision,
  fromDatetimeLocalValue,
  orderRevisionPair,
  toDatetimeLocalValue,
  validateExpiresValue,
  validateScheduleValue,
} from './content-lifecycle';

const NOW = new Date('2026-12-29T12:00:00');

function revision(
  partial: Partial<ContentRevisionResponse>,
): ContentRevisionResponse {
  return {
    id: 1,
    contentId: 10,
    title: '제목',
    slug: 'slug',
    metadata: {},
    workflowStatus: 'DRAFT',
    version: 1,
    scheduledPublishAt: null,
    createdAt: '2026-12-29T10:00:00',
    updatedAt: '2026-12-29T10:00:00',
    expiresAt: null,
    ...partial,
  };
}

describe('content-lifecycle datetime', () => {
  it('서버 UTC ISO와 datetime-local 값을 왕복 변환한다', () => {
    const local = toDatetimeLocalValue('2026-12-30T09:30:00');
    expect(local).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
    // 서버 값은 UTC 벽시각, 입력은 로컬이라 왕복하면 원래 UTC 값으로 돌아온다.
    expect(fromDatetimeLocalValue(local)).toBe('2026-12-30T09:30:00');
    expect(toDatetimeLocalValue(null)).toBe('');
    expect(toDatetimeLocalValue('not-a-date')).toBe('');
    expect(fromDatetimeLocalValue('')).toBeNull();
  });

  it('예약 시각은 미래여야 하고 만료보다 이전이어야 한다', () => {
    expect(validateScheduleValue('', null, NOW)).toContain('지정');
    expect(validateScheduleValue('2026-12-29T11:00', null, NOW)).toContain(
      '이후',
    );
    expect(validateScheduleValue('2026-12-30T09:00', null, NOW)).toBeNull();
    expect(
      validateScheduleValue(
        '2026-12-30T09:00',
        '2026-12-29T08:00:00',
        NOW,
      ),
    ).toContain('만료');
  });

  it('만료 시각은 빈 값(해제)을 허용하고 예약보다 이후여야 한다', () => {
    expect(validateExpiresValue('', null, NOW)).toBeNull();
    expect(validateExpiresValue('2026-12-29T11:00', null, NOW)).toContain(
      '이후',
    );
    expect(
      validateExpiresValue('2026-12-30T09:00', '2026-12-31T09:00:00', NOW),
    ).toContain('예약');
    expect(
      validateExpiresValue('2027-01-05T09:00', '2026-12-31T09:00:00', NOW),
    ).toBeNull();
  });
});

describe('content-lifecycle revisions', () => {
  it('예약 중인 리비전을 찾는다', () => {
    const scheduled = revision({
      id: 3,
      version: 3,
      workflowStatus: 'SCHEDULED',
      scheduledPublishAt: '2026-12-30T09:00:00',
    });
    expect(
      findScheduledRevision([scheduled, revision({ id: 2, version: 2 })]),
    ).toBe(scheduled);
    expect(findScheduledRevision([revision({})])).toBeNull();
  });

  it('비교 쌍을 오래된 버전부터 정렬한다', () => {
    const older = revision({ id: 1, version: 1 });
    const newer = revision({ id: 2, version: 2 });
    expect(orderRevisionPair(newer, older)).toEqual([older, newer]);
  });

  it('필드 비교에서 변경된 항목을 표시한다', () => {
    const rows = diffRevisionFields(
      revision({ title: '이전 제목' }),
      revision({
        title: '새 제목',
        workflowStatus: 'SCHEDULED',
        scheduledPublishAt: '2026-12-30T09:00:00',
        version: 2,
      }),
    );
    const byLabel = new Map(rows.map((row) => [row.label, row]));
    expect(byLabel.get('제목')).toMatchObject({
      from: '이전 제목',
      to: '새 제목',
      changed: true,
    });
    expect(byLabel.get('슬러그')?.changed).toBe(false);
    expect(byLabel.get('워크플로 상태')?.to).toBe('예약 발행');
    expect(byLabel.get('예약 발행 시각')?.changed).toBe(true);
  });
});
