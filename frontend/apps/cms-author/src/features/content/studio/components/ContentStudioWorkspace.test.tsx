import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { ToastProvider } from '@/shared/components/toast/ToastProvider';

import { ContentStudioWorkspace } from './ContentStudioWorkspace';

import '@testing-library/jest-dom/vitest';
import type { AnyStudioBlock } from '@sunset/cms-blocks';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

function Harness({ initial }: Readonly<{ initial: AnyStudioBlock[] }>) {
  const [blocks, setBlocks] = useState<AnyStudioBlock[]>(initial);
  const [queryClient] = useState(() => new QueryClient());
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <ContentStudioWorkspace blocks={blocks} setBlocks={setBlocks} />
        <output data-testid="block-summary">
          {blocks
            .map((b) => `${b.type}:${(b.data as any)?.text ?? ''}`)
            .join('|')}
        </output>
      </ToastProvider>
    </QueryClientProvider>
  );
}

const heading = (id: string, text: string): AnyStudioBlock => ({
  id,
  type: 'HEADING',
  data: { text, level: 2, align: 'left', variant: 'default' },
});

describe('ContentStudioWorkspace 블록 조작', () => {
  it('팔레트에서 삽입하면 편집 모달이 열리고 수정이 캔버스에 반영된다', async () => {
    render(<Harness initial={[]} />);
    await userEvent.click(
      screen.getByRole('button', { name: '제목 블록을 캔버스에 추가' }),
    );
    expect(await screen.findByText('제목 설정')).toBeInTheDocument();
    const input = await screen.findByPlaceholderText('섹션 제목을 입력하세요');
    await userEvent.clear(input);
    await userEvent.type(input, '삽입한 제목');
    await userEvent.click(screen.getByRole('button', { name: /확인/ }));
    await waitFor(() =>
      expect(screen.getByTestId('block-summary')).toHaveTextContent(
        'HEADING:삽입한 제목',
      ),
    );
  });

  it('빈 제목은 확인이 막히고 사유가 보인다', async () => {
    render(<Harness initial={[heading('h1', '기존 제목')]} />);
    await userEvent.click(screen.getByRole('button', { name: '블록 설정' }));
    const input = await screen.findByPlaceholderText('섹션 제목을 입력하세요');
    await userEvent.clear(input);
    expect(await screen.findByRole('alert')).toHaveTextContent(
      '제목 텍스트를 입력하세요.',
    );
    expect(screen.getByRole('button', { name: /확인/ })).toBeDisabled();
  });

  it('복제와 삭제가 동작한다', async () => {
    render(<Harness initial={[heading('h1', '하나')]} />);
    await userEvent.click(screen.getByRole('button', { name: '블록 복제' }));
    await waitFor(() =>
      expect(screen.getByTestId('block-summary')).toHaveTextContent(
        'HEADING:하나|HEADING:하나',
      ),
    );
    const deleteButtons = screen.getAllByRole('button', { name: '블록 삭제' });
    await userEvent.click(deleteButtons[0]);
    await waitFor(() =>
      expect(screen.getByTestId('block-summary')).toHaveTextContent(
        /^HEADING:하나$/,
      ),
    );
  });

  it('순서 변경 핸들은 키보드 포커스를 받을 수 있다', () => {
    render(<Harness initial={[heading('h1', '하나'), heading('h2', '둘')]} />);
    const handles = screen.getAllByRole('button', { name: '순서 변경' });
    expect(handles).toHaveLength(2);
    handles[0].focus();
    expect(handles[0]).toHaveFocus();
    // 실제 키보드 드래그(Space·방향키)는 레이아웃 좌표가 필요해 jsdom에서 검증 불가.
    // KeyboardSensor 등록과 핸들 포커스 가능 여부까지만 확인한다.
  });
});
