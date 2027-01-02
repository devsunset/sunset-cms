import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getContentLockToken } from '@/features/content/content/lib/content-lock';

import { useContentLock } from './useContentLock';

import { act, renderHook, waitFor } from '@testing-library/react';

function lockResponse(data: Record<string, unknown>) {
  return {
    ok: true,
    status: 200,
    json: async () => ({ success: true, message: '', data }),
  };
}

const OWNED = {
  contentId: 5,
  locked: true,
  ownedByMe: true,
  holderUserId: 'author1',
  holderUsername: '작성자',
  acquiredAt: '2027-01-02T10:00:00',
  heartbeatAt: '2027-01-02T10:00:00',
  expiresAt: '2027-01-02T10:01:30',
  lockToken: 'token-1',
};

const OTHER = {
  ...OWNED,
  ownedByMe: false,
  holderUserId: 'editor1',
  holderUsername: '편집자',
  lockToken: null,
};

describe('useContentLock', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('진입 시 잠금을 획득하고 토큰을 보관한다', async () => {
    const fetchMock = vi.fn(async () => lockResponse(OWNED));
    vi.stubGlobal('fetch', fetchMock);

    const { result, unmount } = renderHook(() => useContentLock(5, true));

    await waitFor(() => expect(result.current.state).toBe('owned'));
    expect(getContentLockToken(5)).toBe('token-1');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/content/contents/5/lock/acquire',
      expect.objectContaining({ method: 'POST' }),
    );

    unmount();
    // 언마운트 시 해제 요청을 보내고 토큰을 지운다.
    expect(getContentLockToken(5)).toBeNull();
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/admin/content/contents/5/lock/release',
        expect.objectContaining({ method: 'POST' }),
      ),
    );
  });

  it('다른 사용자가 보유 중이면 읽기 전용 상태가 된다', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => lockResponse(OTHER)));

    const { result } = renderHook(() => useContentLock(5, true));

    await waitFor(() => expect(result.current.state).toBe('locked-by-other'));
    expect(result.current.lock?.holderUsername).toBe('편집자');
    expect(getContentLockToken(5)).toBeNull();
  });

  it('강제 해제 후 이 창이 획득한다', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(lockResponse(OTHER))
      .mockResolvedValueOnce(
        lockResponse({ ...OTHER, locked: false, ownedByMe: false, holderUserId: null }),
      )
      .mockResolvedValueOnce(lockResponse(OWNED));
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useContentLock(5, true));
    await waitFor(() => expect(result.current.state).toBe('locked-by-other'));

    await act(async () => {
      await result.current.forceReleaseAndAcquire();
    });

    expect(result.current.state).toBe('owned');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/admin/content/contents/5/lock/force-release',
      expect.objectContaining({ method: 'POST' }),
    );
  });

  it('획득 실패 시 오류 상태를 보여준다', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: false,
        status: 500,
        json: async () => ({ success: false, message: '서버 오류', data: null }),
      })),
    );

    const { result } = renderHook(() => useContentLock(5, true));

    await waitFor(() => expect(result.current.state).toBe('error'));
    expect(result.current.errorMessage).toBe('서버 오류');
  });

  it('비활성 상태에서는 획득하지 않는다', async () => {
    const fetchMock = vi.fn(async () => lockResponse(OWNED));
    vi.stubGlobal('fetch', fetchMock);

    const { result } = renderHook(() => useContentLock(5, false));

    expect(result.current.state).toBe('acquiring');
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
