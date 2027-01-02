import { describe, expect, it, vi } from 'vitest';

import type { UseContentLockResult } from '@/features/content/content/hooks/useContentLock';

import { ContentLockBanner } from './ContentLockBanner';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('@/shared/lib/confirm-action', () => ({
  confirmAction: vi.fn(async () => true),
}));

function lockState(partial: Partial<UseContentLockResult>): UseContentLockResult {
  return {
    state: 'locked-by-other',
    lock: {
      contentId: 5,
      locked: true,
      ownedByMe: false,
      holderUserId: 'editor1',
      holderUsername: '편집자',
      acquiredAt: '2027-01-02T10:00:00',
      heartbeatAt: '2027-01-02T10:00:00',
      expiresAt: '2027-01-02T10:01:30',
      lockToken: null,
    },
    errorMessage: null,
    reacquire: vi.fn(async () => undefined),
    forceReleaseAndAcquire: vi.fn(async () => undefined),
    ...partial,
  };
}

describe('ContentLockBanner', () => {
  it('본인 보유 시에는 아무것도 표시하지 않는다', () => {
    const { container } = render(
      <ContentLockBanner lockState={lockState({ state: 'owned' })} canForceRelease />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('다른 사용자 보유 시 보유자와 읽기 전용 안내를 보여준다', () => {
    render(<ContentLockBanner lockState={lockState({})} canForceRelease={false} />);
    expect(screen.getByRole('alert')).toHaveTextContent('편집자님이 편집 중입니다');
    expect(screen.getByRole('alert')).toHaveTextContent('읽기 전용');
    expect(screen.queryByRole('button', { name: '강제 해제하고 편집' })).toBeNull();
    expect(screen.getByRole('button', { name: '잠금 상태 다시 확인' })).toBeInTheDocument();
  });

  it('권한자에게만 강제 해제 버튼을 보여주고 실행한다', async () => {
    const state = lockState({});
    render(<ContentLockBanner lockState={state} canForceRelease />);
    await userEvent.click(screen.getByRole('button', { name: '강제 해제하고 편집' }));
    expect(state.forceReleaseAndAcquire).toHaveBeenCalledTimes(1);
  });

  it('다른 창 보유 시 이어서 편집 버튼을 보여준다', async () => {
    const state = lockState({ state: 'lost-to-other-window' });
    render(<ContentLockBanner lockState={state} canForceRelease={false} />);
    expect(screen.getByRole('alert')).toHaveTextContent('다른 창에서');
    await userEvent.click(screen.getByRole('button', { name: '이 창에서 이어서 편집' }));
    expect(state.reacquire).toHaveBeenCalledTimes(1);
  });
});
