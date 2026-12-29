import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ContentTrashPage } from './ContentTrashPage';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const trashItems = [
  {
    id: 7,
    title: '삭제된 공지',
    slug: 'old-notice',
    metadata: {},
    status: 'UNPUBLISHED',
    serviceStatus: 'UNPUBLISHED',
    workflowStatus: 'DRAFT',
    authorId: 1,
    siteNodeNamePath: '공지사항',
    createdAt: '2026-12-20T10:00:00',
    updatedAt: '2026-12-20T10:00:00',
    deletedAt: '2026-12-28T10:00:00',
    deletedBy: 'sunset',
  },
];

vi.mock('@/features/content/content/hooks/useContents', () => ({
  useContentTrash: () => ({
    data: {
      success: true,
      data: { total: 1, page: 0, size: 20, items: trashItems },
    },
    error: null,
    isLoading: false,
    refetch: vi.fn(),
  }),
}));

const restoreMock = vi.fn(async (..._args: unknown[]) => ({ success: true, data: trashItems[0] }));
const purgeMock = vi.fn(async (..._args: unknown[]) => ({ success: true, data: null }));
vi.mock('@/features/content/content/services/content', () => ({
  restoreContentFromTrash: (...args: unknown[]) => restoreMock(...args),
  purgeContentFromTrash: (...args: unknown[]) => purgeMock(...args),
}));

vi.mock('@/shared/components/toast/ToastProvider', () => ({
  useToast: () => ({ push: vi.fn() }),
}));
vi.mock('@/shared/hooks/useToastQueryError', () => ({
  useToastQueryError: () => undefined,
}));
vi.mock('@/shared/lib/use-transition-global-loading', () => ({
  useTransitionGlobalLoading: () => undefined,
}));
vi.mock('@/shared/lib/global-loading-store', () => ({
  runWithGlobalLoading: (fn: () => Promise<unknown>) => fn(),
}));

function renderPage() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <ContentTrashPage />
    </QueryClientProvider>,
  );
}

describe('ContentTrashPage', () => {
  beforeEach(() => {
    restoreMock.mockClear();
    purgeMock.mockClear();
  });

  it('휴지통 목록과 삭제 정보를 보여 주고 복원한다', async () => {
    renderPage();
    expect(screen.getByText(/삭제된 공지/)).toBeInTheDocument();
    expect(screen.getByText(/공지사항/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '복원' }));
    await waitFor(() => expect(restoreMock).toHaveBeenCalledWith(7));
  });

  it('영구 삭제는 확인 문구를 입력해야 실행된다', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: /영구 삭제/ }));
    const runButton = screen.getByRole('button', { name: '영구 삭제 실행' });
    expect(runButton).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/확인 문구/), {
      target: { value: '영구 삭제' },
    });
    expect(runButton).toBeEnabled();
    fireEvent.click(runButton);
    await waitFor(() => expect(purgeMock).toHaveBeenCalledWith(7));
  });
});
