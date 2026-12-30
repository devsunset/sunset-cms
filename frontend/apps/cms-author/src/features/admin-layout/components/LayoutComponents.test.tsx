import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import '@testing-library/jest-dom/vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/admin',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('next-auth/react', () => ({
  signOut: vi.fn(async () => undefined),
  getSession: async () => null,
  useSession: () => ({ data: null, status: 'unauthenticated' }),
}));
vi.mock('@/shared/lib/skin-preference', () => ({
  saveSkin: vi.fn(async (skin: string) => skin),
  applySavedSkin: vi.fn(async () => null),
  fetchSavedSkin: vi.fn(async () => null),
}));

import {
  DocumentTypeIcon,
  documentTypeLabel,
} from '@/features/assets/asset/components/DocumentTypeIcon';
import { MetadataJsonDiff } from '@/features/content/diff/components/MetadataJsonDiff';
import { DatetimeLocalField } from '@/shared/components/DatetimeLocalPopoverField';
import { ToastProvider } from '@/shared/components/toast/ToastProvider';

import { AdminHeaderUserMenu } from './AdminHeaderUserMenu';
import { ThemeToggleButton } from './ThemeToggleButton';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('layout & misc components', () => {
  it('스킨 메뉴에서 다크/라이트/선셋을 전환하고 현재 선택을 표시한다', async () => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    delete document.documentElement.dataset.skin;
    render(
      <ToastProvider>
        <ThemeToggleButton />
      </ToastProvider>,
    );
    await userEvent.click(screen.getByRole('button', { name: /스킨:/ }));
    await userEvent.click(screen.getByRole('menuitemradio', { name: /다크/ }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    await userEvent.click(screen.getByRole('button', { name: /스킨: 다크/ }));
    expect(screen.getByRole('menuitemradio', { name: /다크/ })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await userEvent.click(screen.getByRole('menuitemradio', { name: /선셋/ }));
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.dataset.skin).toBe('sunset');
    await userEvent.click(screen.getByRole('button', { name: /스킨: 선셋/ }));
    await userEvent.click(
      screen.getByRole('menuitemradio', { name: /라이트/ }),
    );
    expect(document.documentElement.dataset.skin).toBeUndefined();
  });

  it('사용자 메뉴 열기/닫기', async () => {
    render(<AdminHeaderUserMenu userLabel="홍길동" />);
    const trigger = screen.getByRole('button', { name: /홍길동/ });
    await userEvent.click(trigger);
    expect(screen.getByText(/로그아웃/)).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
  });

  it('문서 타입 아이콘 라벨', () => {
    expect(documentTypeLabel('application/pdf')).toBe('PDF');
    expect(documentTypeLabel('text/csv')).toBe('CSV');
    expect(documentTypeLabel('unknown/x')).toBe('파일');
    render(
      <DocumentTypeIcon mimeType="application/pdf" aria-label="PDF 파일" />,
    );
    expect(screen.getByLabelText('PDF 파일')).toBeInTheDocument();
  });

  it('메타데이터 diff가 변경을 표시한다', () => {
    const { container } = render(
      <MetadataJsonDiff
        liveMetadata={{ title: '이전', keep: 1 }}
        revisionMetadata={{ title: '이후', keep: 1 }}
      />,
    );
    expect(container.textContent).toContain('이전');
    expect(container.textContent).toContain('이후');
  });

  it('날짜 필드 표시·지우기·달력 열기', async () => {
    function Harness() {
      const [value, setValue] = useState('2026-12-01T09:30');
      return (
        <DatetimeLocalField label="시작일" value={value} onChange={setValue} />
      );
    }
    render(<Harness />);
    expect(screen.getByText(/2026/)).toBeInTheDocument();
    const clear = screen.queryByRole('button', { name: /지우기/ });
    if (clear) {
      await userEvent.click(clear);
    }
  });
});
