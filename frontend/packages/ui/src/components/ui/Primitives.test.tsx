import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Badge } from './Badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from './Card';
import { Input } from './Input';
import { Label } from './Label';
import { PageTitle } from './PageTitle';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './Table';

import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

describe('UI primitives', () => {
  it('Badge/Card/Table/PageTitle/Label을 렌더링한다', async () => {
    const onClick = vi.fn();
    render(
      <div>
        <Badge variant="muted">게시됨</Badge>
        <Card>
          <CardHeader>
            <CardTitle>카드 제목</CardTitle>
            <CardDescription>카드 설명</CardDescription>
          </CardHeader>
          <CardContent>카드 본문</CardContent>
          <CardFooter>
            <button type="button" onClick={onClick}>
              카드 액션
            </button>
          </CardFooter>
        </Card>
        <PageTitle
          title="페이지 제목"
          description="페이지 설명"
          actions={<span>액션</span>}
        />
        <Label htmlFor="name-input">이름</Label>
        <Input id="name-input" placeholder="이름 입력" />
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>제목</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow>
              <TableCell>행 값</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>,
    );
    expect(screen.getByText('게시됨')).toBeInTheDocument();
    expect(screen.getByText('카드 본문')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: '페이지 제목' }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('이름')).toBeInTheDocument();
    expect(
      screen.getByRole('columnheader', { name: '제목' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('cell', { name: '행 값' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '카드 액션' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('Input은 입력·지우기·타입별 최대 길이를 동작시킨다', async () => {
    const onChange = vi.fn();
    const onClear = vi.fn();
    function Harness() {
      const [value, setValue] = useState('');
      return (
        <Input
          aria-label="검색어"
          type="search"
          value={value}
          onClear={onClear}
          onChange={(e) => {
            setValue(e.target.value);
            onChange(e.target.value);
          }}
        />
      );
    }
    render(<Harness />);
    const input = screen.getByLabelText('검색어');
    expect(input).toHaveAttribute('maxLength', '500');
    await userEvent.type(input, '공지');
    expect(input).toHaveValue('공지');
    await userEvent.click(
      screen.getByRole('button', { name: '입력값 지우기' }),
    );
    expect(onClear).toHaveBeenCalledTimes(1);
    // clear는 input 이벤트를 발생시켜 제어 컴포넌트 값을 비운다
    expect(input).toHaveValue('');
  });

  it('Input disabled/readOnly에서는 지우기 버튼을 숨긴다', () => {
    render(
      <div>
        <Input aria-label="비활성" value="값" disabled onChange={vi.fn()} />
        <Input aria-label="읽기전용" value="값" readOnly onChange={vi.fn()} />
        <Input
          aria-label="비밀번호"
          type="password"
          value="secret"
          onChange={vi.fn()}
        />
      </div>,
    );
    expect(screen.queryByRole('button', { name: '입력값 지우기' })).toBeNull();
    expect(screen.getByLabelText('비밀번호')).toHaveAttribute(
      'maxLength',
      '128',
    );
  });
});
