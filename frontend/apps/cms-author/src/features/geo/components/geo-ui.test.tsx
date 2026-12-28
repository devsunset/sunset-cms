import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import {
  AsyncBlock,
  EmptyState,
  ErrorState,
  GeoButton,
  GeoDropdown,
  GeoToggle,
  LoadingState,
  NoticeBanner,
  SectionCard,
} from './geo-ui';

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('geo-ui', () => {
  it('드롭다운 열기·선택·Esc 닫기, 토글, 버튼', async () => {
    function Harness() {
      const [value, setValue] = useState('a');
      const [checked, setChecked] = useState(false);
      return (
        <div>
          <GeoDropdown
            label="모델"
            value={value}
            required
            options={[
              { value: 'a', label: '모델 A' },
              { value: 'b', label: '모델 B' },
            ]}
            onChange={setValue}
          />
          <GeoToggle label="활성" checked={checked} onChange={setChecked} />
          <p>{`${value}/${String(checked)}`}</p>
        </div>
      );
    }
    render(<Harness />);
    await userEvent.click(screen.getByRole('button', { name: /모델 A/ }));
    expect(screen.getByRole('listbox', { name: '모델' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: /모델 B/ }));
    expect(screen.getByText('b/false')).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).toBeNull();
    await userEvent.click(screen.getByRole('switch', { name: /활성/ }));
    expect(screen.getByText('b/true')).toBeInTheDocument();
    // Esc로 닫기
    await userEvent.click(screen.getByRole('button', { name: /모델 B/ }));
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('상태 컴포넌트와 AsyncBlock 우선순위', async () => {
    const onRetry = vi.fn();
    const onClick = vi.fn();
    const { rerender } = render(
      <SectionCard
        title="섹션"
        description="설명"
        actions={<GeoButton onClick={onClick}>실행</GeoButton>}
      >
        <NoticeBanner tone="error">오류 안내</NoticeBanner>
        <LoadingState />
        <EmptyState title="비어 있음" />
        <ErrorState message="실패" onRetry={onRetry} />
      </SectionCard>,
    );
    await userEvent.click(screen.getByRole('button', { name: '실행' }));
    await userEvent.click(screen.getByRole('button', { name: '다시 시도' }));
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onRetry).toHaveBeenCalledTimes(1);

    rerender(
      <AsyncBlock loading error="오류" isEmpty>
        <p>본문</p>
      </AsyncBlock>,
    );
    expect(screen.queryByText('본문')).toBeNull();
    rerender(
      <AsyncBlock loading={false} error="오류" isEmpty>
        <p>본문</p>
      </AsyncBlock>,
    );
    expect(screen.getByText('오류')).toBeInTheDocument();
    rerender(
      <AsyncBlock loading={false} isEmpty emptyTitle="없음">
        <p>본문</p>
      </AsyncBlock>,
    );
    expect(screen.getByText('없음')).toBeInTheDocument();
    rerender(
      <AsyncBlock loading={false}>
        <p>본문</p>
      </AsyncBlock>,
    );
    expect(screen.getByText('본문')).toBeInTheDocument();
  });
});
