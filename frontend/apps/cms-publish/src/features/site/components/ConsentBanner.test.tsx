import { afterEach, describe, expect, it, vi } from 'vitest';

import { CONSENT_REOPEN_EVENT, CONSENT_STORAGE_KEY } from '../lib/consent';
import { ConsentBanner } from './ConsentBanner';

import '@testing-library/jest-dom/vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

afterEach(() => {
  vi.restoreAllMocks();
  window.localStorage.clear();
});

function mockConsentFetch(ok = true) {
  const fetchMock = vi.fn(async () => ({
    ok,
    status: ok ? 200 : 500,
    json: async () =>
      ok
        ? { success: true, data: true }
        : { success: false, message: '기록 실패' },
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

describe('ConsentBanner', () => {
  it('shows banner, records grant on server and hides', async () => {
    const fetchMock = mockConsentFetch();
    render(
      <ConsentBanner
        policyVersion={2}
        bannerMessage="쿠키 안내 문구"
        privacyHref="/privacy"
      />,
    );

    expect(await screen.findByText('쿠키 안내 문구', { exact: false })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '동의' }));

    await waitFor(() =>
      expect(screen.queryByRole('region', { name: '쿠키·개인정보 동의' })).toBeNull(),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/site/consent',
      expect.objectContaining({ method: 'POST' }),
    );
    const stored = JSON.parse(
      window.localStorage.getItem(CONSENT_STORAGE_KEY) ?? '{}',
    ) as { decision?: string; policyVersion?: number };
    expect(stored.decision).toBe('GRANT');
    expect(stored.policyVersion).toBe(2);
  });

  it('stays hidden after a decision on the current version', async () => {
    window.localStorage.setItem(
      CONSENT_STORAGE_KEY,
      JSON.stringify({ decision: 'DENY', policyVersion: 2, decidedAt: '' }),
    );
    render(
      <ConsentBanner policyVersion={2} bannerMessage="안내" privacyHref="/privacy" />,
    );
    await act(async () => {});
    expect(screen.queryByRole('region', { name: '쿠키·개인정보 동의' })).toBeNull();
  });

  it('reopens for withdrawal from the footer event', async () => {
    const fetchMock = mockConsentFetch();
    window.localStorage.setItem(
      CONSENT_STORAGE_KEY,
      JSON.stringify({ decision: 'GRANT', policyVersion: 2, decidedAt: '' }),
    );
    render(
      <ConsentBanner policyVersion={2} bannerMessage="안내" privacyHref="/privacy" />,
    );
    await act(async () => {
      window.dispatchEvent(new Event(CONSENT_REOPEN_EVENT));
    });

    const withdraw = await screen.findByRole('button', { name: '동의 철회' });
    await userEvent.click(withdraw);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const stored = JSON.parse(
      window.localStorage.getItem(CONSENT_STORAGE_KEY) ?? '{}',
    ) as { decision?: string };
    expect(stored.decision).toBe('WITHDRAW');
    expect(await screen.findByText(/철회했습니다/)).toBeInTheDocument();
  });

  it('keeps banner visible and shows error when recording fails', async () => {
    mockConsentFetch(false);
    render(
      <ConsentBanner policyVersion={1} bannerMessage="안내" privacyHref="/privacy" />,
    );
    await userEvent.click(await screen.findByRole('button', { name: '거부' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('기록 실패');
    expect(screen.getByRole('region', { name: '쿠키·개인정보 동의' })).toBeInTheDocument();
  });
});
