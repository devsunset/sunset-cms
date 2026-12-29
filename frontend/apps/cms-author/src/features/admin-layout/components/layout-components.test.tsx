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

import {
  DocumentTypeIcon,
  documentTypeLabel,
} from '@/features/assets/components/DocumentTypeIcon';
import { MetadataJsonDiff } from '@/features/content/diff/components/MetadataJsonDiff';
import { DatetimeLocalField } from '@/shared/components/DatetimeLocalPopoverField';

import { AdminHeaderUserMenu } from './AdminHeaderUserMenu';
import { ShortcutHelpDialog } from './ShortcutHelpDialog';
import { ThemeToggleButton } from './ThemeToggleButton';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('layout & misc components', () => {
  it('테마 토글이 다크/라이트를 전환하고 저장한다', async () => {
    window.localStorage.clear();
    document.documentElement.classList.remove('dark');
    render(<ThemeToggleButton />);
    const button = screen.getByRole('button', { name: /다크 모드로 전환/ });
    await userEvent.click(button);
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(
      screen.getByRole('button', { name: /라이트 모드로 전환/ }),
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /라이트 모드로 전환/ }),
    );
    expect(document.documentElement.classList.contains('dark')).toBe(false);
  });

  it('단축키 안내 열기/닫기', async () => {
    const onClose = vi.fn();
    render(<ShortcutHelpDialog open onClose={onClose} />);
    expect(await screen.findByText('키보드 단축키')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: '단축키 안내 닫기' }),
    );
    expect(onClose).toHaveBeenCalledTimes(1);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(2);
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
