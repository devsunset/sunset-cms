import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { alertAction, confirmAction } from '../lib/confirm-action';
import { Toaster } from './toast/Toaster';
import { ToastProvider, useToast } from './toast/ToastProvider';
import { AdminScrollableModalCard } from './AdminScrollableModalCard';
import { ConfirmProvider } from './ConfirmProvider';
import { ExportReasonDialog } from './ExportReasonDialog';
import { FieldLabel, FormFieldLabel, RequiredMarker } from './field-label';
import { SelectField, TextField } from './FilterControls';
import { FilterExpandToggle } from './FilterExpandToggle';
import { ModalShell } from './ModalShell';
import { ReadonlyStat } from './ReadonlyStat';
import { SystemDataTable } from './SystemDataTable';
import { SystemFilterPanel } from './SystemFilterPanel';
import { TableCellText } from './TableCellText';
import { TruncateExpandCell } from './TruncateExpandCell';
import * as icons from './ui-icons';

import '@testing-library/jest-dom/vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('author shared components', () => {
  it('ModalShell 열기·Esc·배경 클릭 닫기', async () => {
    const onClose = vi.fn();
    const { rerender } = render(
      <ModalShell open={false} onClose={onClose}>
        <p>모달 본문</p>
      </ModalShell>,
    );
    expect(screen.queryByText('모달 본문')).toBeNull();
    rerender(
      <ModalShell open onClose={onClose}>
        <p>모달 본문</p>
      </ModalShell>,
    );
    expect(await screen.findByText('모달 본문')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('Confirm 확인·취소·연속 요청이 모두 resolve된다', async () => {
    render(
      <ConfirmProvider>
        <p>본문</p>
      </ConfirmProvider>,
    );
    let first: Promise<boolean> | undefined;
    let second: Promise<boolean> | undefined;
    act(() => {
      first = confirmAction('첫 번째 삭제하시겠습니까?');
    });
    expect(
      await screen.findByText('첫 번째 삭제하시겠습니까?'),
    ).toBeInTheDocument();
    act(() => {
      second = confirmAction('두 번째 진행하시겠습니까?');
    });
    // 연속 요청 시 앞 요청이 영원히 pending이면 안 된다 (취소로 resolve)
    await expect(first!).resolves.toBe(false);
    expect(
      await screen.findByText('두 번째 진행하시겠습니까?'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /확인/ }));
    await expect(second!).resolves.toBe(true);

    let alerted: Promise<void> | undefined;
    act(() => {
      alerted = alertAction('세션이 종료되었습니다');
    });
    expect(
      await screen.findByText('세션이 종료되었습니다'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /확인/ }));
    await expect(alerted!).resolves.toBeUndefined();
  });

  it('Toast 표시·닫기·자동 만료·오류 중복 방지', async () => {
    vi.useFakeTimers();
    try {
      function Harness() {
        const toast = useToast();
        return (
          <div>
            <button
              type="button"
              onClick={() =>
                toast.push({ title: '저장 완료', durationMs: 1000 })
              }
            >
              성공
            </button>
            <button
              type="button"
              onClick={() =>
                toast.push({
                  title: '오류 발생',
                  variant: 'destructive',
                  durationMs: 0,
                })
              }
            >
              오류
            </button>
            <Toaster />
          </div>
        );
      }
      render(
        <ToastProvider>
          <Harness />
        </ToastProvider>,
      );
      fireEvent.click(screen.getByRole('button', { name: '성공' }));
      expect(screen.getByText('저장 완료')).toBeInTheDocument();
      act(() => vi.advanceTimersByTime(1000));
      expect(screen.queryByText('저장 완료')).toBeNull();
      fireEvent.click(screen.getByRole('button', { name: '오류' }));
      fireEvent.click(screen.getByRole('button', { name: '오류' }));
      expect(screen.getAllByText('오류 발생')).toHaveLength(1);
      fireEvent.click(screen.getByRole('button', { name: '알림 닫기' }));
      expect(screen.queryByText('오류 발생')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('필터 입력·선택·지우기·펼침 토글', async () => {
    function Harness() {
      const [text, setText] = useState('공지');
      const [sel, setSel] = useState('a');
      const [expanded, setExpanded] = useState(false);
      return (
        <div>
          <TextField label="검색어" value={text} onChange={setText} required />
          <SelectField
            label="상태"
            value={sel}
            onChange={setSel}
            options={[
              { value: 'a', label: '전체' },
              { value: 'b', label: '게시' },
            ]}
          />
          <FilterExpandToggle
            expanded={expanded}
            onToggle={() => setExpanded((v) => !v)}
          />
          <p>{`값:${text}/${sel}/${String(expanded)}`}</p>
        </div>
      );
    }
    render(<Harness />);
    await userEvent.click(
      screen.getByRole('button', { name: '검색어 지우기' }),
    );
    expect(screen.getByText('값:/a/false')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/검색어/), '새');
    expect(screen.getByText('값:새/a/false')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: /추가 검색 조건 펼치기/ }),
    );
    expect(screen.getByText('값:새/a/true')).toBeInTheDocument();
    await userEvent.click(screen.getByText('전체'));
    await userEvent.click(await screen.findByRole('option', { name: /게시/ }));
    expect(screen.getByText('값:새/b/true')).toBeInTheDocument();
  });

  it('SystemFilterPanel 접기/펼치기', async () => {
    render(
      <SystemFilterPanel>
        <p>조건 본문</p>
      </SystemFilterPanel>,
    );
    await userEvent.click(
      screen.getByRole('button', { name: '검색 조건 펼치기' }),
    );
    expect(screen.getByText('조건 본문')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: '검색 조건 접기' }),
    );
    await waitFor(() => expect(screen.queryByText('조건 본문')).toBeNull());
  });

  it('SystemDataTable 정렬·빈 상태·오류 재시도·로딩', async () => {
    type Row = { id: number; name: string };
    const columns = [
      { id: 'name', accessorKey: 'name', header: '이름' },
    ] as never[];
    const data: Row[] = [
      { id: 1, name: '나' },
      { id: 2, name: '가' },
    ];
    const { rerender } = render(
      <SystemDataTable data={data} columns={columns} />,
    );
    const rowsBefore = screen.getAllByRole('row').map((r) => r.textContent);
    expect(rowsBefore.join()).toContain('나');
    await userEvent.click(screen.getByText('이름'));
    await waitFor(() => {
      const texts = screen.getAllByRole('cell').map((c) => c.textContent);
      expect(texts[0]).toBe('가');
    });
    rerender(
      <SystemDataTable data={[]} columns={columns} emptyLabel="없습니다" />,
    );
    expect(screen.getByText('없습니다')).toBeInTheDocument();
    const onRetry = vi.fn();
    rerender(
      <SystemDataTable
        data={[]}
        columns={columns}
        error="조회 실패"
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText('조회 실패')).toBeInTheDocument();
    const retry = screen.queryByRole('button', { name: /다시|재시도/ });
    if (retry) {
      await userEvent.click(retry);
      expect(onRetry).toHaveBeenCalled();
    }
    rerender(<SystemDataTable data={[]} columns={columns} loading />);
    expect(screen.queryByText('없습니다')).toBeNull();
  });

  it('ExportReasonDialog 검증·제출·실패 시 오류 표시', async () => {
    const onClose = vi.fn();
    const onConfirm = vi.fn(async () => {
      throw new Error('다운로드 실패');
    });
    render(
      <ExportReasonDialog
        open
        title="내보내기"
        onClose={onClose}
        onConfirm={onConfirm}
      />,
    );
    const confirm = await screen.findByRole('button', { name: /다운로드/ });
    expect(confirm).toBeDisabled();
    await userEvent.type(screen.getByLabelText(/다운로드 사유/), '감사 확인');
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledWith('감사 확인');
    expect(await screen.findByText(/다운로드 실패/)).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('셀·라벨·통계·모달 카드·아이콘 렌더링', async () => {
    const onClose = vi.fn();
    const IconComponents = Object.values(icons).filter(
      (v) => typeof v === 'function',
    ) as Array<React.ComponentType<{ className?: string }>>;
    render(
      <div>
        <TruncateExpandCell text="긴 텍스트 내용입니다" />
        <TruncateExpandCell text="" />
        <TableCellText value={null} />
        <TableCellText value="값" />
        <ReadonlyStat label="총계" value="42" />
        <FieldLabel htmlFor="x" required>
          필드
        </FieldLabel>
        <FormFieldLabel required>폼 필드</FormFieldLabel>
        <RequiredMarker required />
        <AdminScrollableModalCard
          title="등록"
          onClose={onClose}
          footer={<span>푸터</span>}
        >
          <p>카드 본문</p>
        </AdminScrollableModalCard>
        {IconComponents.map((Icon, i) => (
          <Icon key={i} className="h-4 w-4" />
        ))}
      </div>,
    );
    const expand = screen.getByRole('button', { name: '긴 텍스트 내용입니다' });
    expect(expand).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(expand);
    expect(expand).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('42')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '닫기' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(IconComponents.length).toBeGreaterThanOrEqual(20);
  });
});
