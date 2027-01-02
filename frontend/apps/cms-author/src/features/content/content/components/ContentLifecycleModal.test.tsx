import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { ContentResponse } from '@/features/content/types/types/content';

import { ContentLifecycleModal } from './ContentLifecycleModal';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const revisions = [
  {
    id: 22,
    contentId: 10,
    title: '새 제목',
    slug: 'notice',
    metadata: { body: 'new' },
    workflowStatus: 'EDITING_IN_PROGRESS',
    version: 2,
    scheduledPublishAt: null,
    createdAt: '2026-12-28T10:00:00',
    updatedAt: '2026-12-28T10:00:00',
    expiresAt: null,
  },
  {
    id: 21,
    contentId: 10,
    title: '이전 제목',
    slug: 'notice',
    metadata: { body: 'old' },
    workflowStatus: 'MERGED',
    version: 1,
    scheduledPublishAt: null,
    createdAt: '2026-12-20T10:00:00',
    updatedAt: '2026-12-20T10:00:00',
    expiresAt: null,
  },
];

vi.mock('@/features/content/content/hooks/useContents', () => ({
  useContentRevisions: () => ({
    data: {
      success: true,
      data: { total: 2, page: 0, size: 10, items: revisions },
    },
    error: null,
    isLoading: false,
    refetch: vi.fn(),
  }),
  useContentRevisionDiff: (
    _id: number,
    fromRevisionId: number | null,
    toRevisionId: number | null,
  ) => ({
    data:
      fromRevisionId === null || toRevisionId === null
        ? undefined
        : {
            success: true,
            data: {
              contentId: 10,
              fromRevision: revisions[1],
              toRevision: revisions[0],
            },
          },
    error: null,
    isLoading: false,
  }),
}));

const scheduleMock = vi.fn(async (..._args: unknown[]) => ({ success: true, data: null }));
const cancelScheduleMock = vi.fn(async (..._args: unknown[]) => ({ success: true, data: null }));
const updateMock = vi.fn(async (..._args: unknown[]) => ({ success: true, data: null }));
const restoreRevisionMock = vi.fn(async (..._args: unknown[]) => ({
  success: true,
  data: { id: 10 },
}));
vi.mock('@/features/content/content/services/content', () => ({
  scheduleContent: (...args: unknown[]) => scheduleMock(...args),
  cancelContentSchedule: (...args: unknown[]) => cancelScheduleMock(...args),
  updateContent: (...args: unknown[]) => updateMock(...args),
  restoreContentRevision: (...args: unknown[]) => restoreRevisionMock(...args),
}));

const toastMock = vi.fn();
vi.mock('@/shared/components/toast/ToastProvider', () => ({
  useToast: () => ({ push: toastMock }),
}));
vi.mock('@/shared/lib/use-transition-global-loading', () => ({
  useTransitionGlobalLoading: () => undefined,
}));
vi.mock('@/shared/lib/global-loading-store', () => ({
  runWithGlobalLoading: (fn: () => Promise<unknown>) => fn(),
}));
vi.mock('@/shared/lib/confirm-action', () => ({
  confirmAction: async () => true,
}));

const content: ContentResponse = {
  id: 10,
  title: '새 제목',
  slug: 'notice',
  metadata: {},
  status: 'UNPUBLISHED',
  serviceStatus: 'UNPUBLISHED',
  workflowStatus: 'EDITING_IN_PROGRESS',
  authorId: 1,
  createdAt: '2026-12-20T10:00:00',
  updatedAt: '2026-12-28T10:00:00',
  expiresAt: null,
};

function renderModal(overrides?: Partial<ContentResponse>) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ContentLifecycleModal
        open
        onClose={vi.fn()}
        content={{ ...content, ...overrides }}
        canUpdate
      />
    </QueryClientProvider>,
  );
}

function futureLocalValue(days: number): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

describe('ContentLifecycleModal', () => {
  beforeEach(() => {
    scheduleMock.mockClear();
    cancelScheduleMock.mockClear();
    updateMock.mockClear();
    restoreRevisionMock.mockClear();
    toastMock.mockClear();
  });

  it('미래 시각으로 예약 발행을 등록한다', async () => {
    renderModal();
    fireEvent.change(screen.getByLabelText(/예약 발행 시각/), {
      target: { value: futureLocalValue(1) },
    });
    fireEvent.click(screen.getByRole('button', { name: '예약 발행 등록' }));
    await waitFor(() => expect(scheduleMock).toHaveBeenCalledTimes(1));
    expect(scheduleMock.mock.calls[0][0]).toBe(10);
  });

  it('과거 시각 예약은 막는다', async () => {
    renderModal();
    fireEvent.change(screen.getByLabelText(/예약 발행 시각/), {
      target: { value: '2020-01-01T09:00' },
    });
    fireEvent.click(screen.getByRole('button', { name: '예약 발행 등록' }));
    await waitFor(() => expect(toastMock).toHaveBeenCalled());
    expect(scheduleMock).not.toHaveBeenCalled();
  });

  it('만료 시각을 저장하고 해제한다', async () => {
    renderModal({ expiresAt: '2027-01-31T09:00:00' });
    fireEvent.change(screen.getByLabelText(/만료 시각 \(비우면 해제\)/), {
      target: { value: futureLocalValue(30) },
    });
    fireEvent.click(screen.getByRole('button', { name: '만료 시각 저장' }));
    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(1));
    expect(updateMock.mock.calls[0][1]).toMatchObject({
      expiresAt: expect.any(String),
    });

    await waitFor(() =>
      expect(screen.getByRole('button', { name: '해제 입력' })).toBeEnabled(),
    );
    fireEvent.click(screen.getByRole('button', { name: '해제 입력' }));
    fireEvent.click(screen.getByRole('button', { name: '만료 시각 저장' }));
    await waitFor(() => expect(updateMock).toHaveBeenCalledTimes(2));
    expect(updateMock.mock.calls[1][1]).toEqual({ clearExpiresAt: true, lockToken: null });
  });

  it('리비전 2건을 비교하고 복원한다', async () => {
    renderModal();
    expect(screen.getByText(/v2 · 새 제목/)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('리비전 v2 비교 선택'));
    fireEvent.click(screen.getByLabelText('리비전 v1 비교 선택'));
    fireEvent.click(screen.getByRole('button', { name: '선택한 2건 비교' }));
    expect(await screen.findByText('리비전 비교')).toBeInTheDocument();
    expect(screen.getByText('이전 제목')).toBeInTheDocument();

    const restoreButtons = screen.getAllByRole('button', {
      name: '이 리비전 복원',
    });
    fireEvent.click(restoreButtons[1]);
    await waitFor(() =>
      expect(restoreRevisionMock).toHaveBeenCalledWith(10, 21, null),
    );
  });
});
