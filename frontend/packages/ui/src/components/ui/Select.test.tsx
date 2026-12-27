import * as React from 'react';
import { describe, expect, it, vi } from 'vitest';

import { Select } from './Select';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

function BasicSelect({
  onChange,
  ...props
}: React.ComponentProps<typeof Select>) {
  return (
    <Select aria-label="상태" onChange={onChange} {...props}>
      <option value="">전체</option>
      <option value="ACTIVE">사용</option>
      <option value="INACTIVE" disabled>
        미사용
      </option>
      <optgroup label="기타">
        <option value="ARCHIVED">보관</option>
      </optgroup>
    </Select>
  );
}

describe('Select', () => {
  it('선택값을 표시하고 클릭으로 열어 옵션을 고르면 e.target.value로 알린다', async () => {
    const onChange = vi.fn();
    render(<BasicSelect value="" onChange={onChange} />);
    const combobox = screen.getByRole('combobox', { name: '상태' });
    expect(combobox).toHaveTextContent('전체');

    await userEvent.click(combobox);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '기타' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('option', { name: '보관' }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0][0].target.value).toBe('ARCHIVED');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('키보드: 열기 → 방향키(비활성 건너뜀) → Enter 선택, Esc 닫기', async () => {
    const onChange = vi.fn();
    render(<BasicSelect defaultValue="" onChange={onChange} />);
    const combobox = screen.getByRole('combobox', { name: '상태' });
    combobox.focus();

    await userEvent.keyboard('{Enter}');
    expect(combobox).toHaveAttribute('aria-expanded', 'true');
    await userEvent.keyboard('{ArrowDown}'); // 사용
    await userEvent.keyboard('{ArrowDown}'); // 미사용(disabled) 건너뛰고 보관
    expect(combobox.getAttribute('aria-activedescendant')).toBe(
      screen.getByRole('option', { name: '보관' }).id,
    );
    await userEvent.keyboard('{Enter}');
    expect(onChange.mock.calls.at(-1)?.[0].target.value).toBe('ARCHIVED');
    expect(combobox).toHaveTextContent('보관');

    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('닫힌 상태에서 방향키·Home/End·타이핑 검색으로 값을 바꾼다', async () => {
    const onValueChange = vi.fn();
    render(<BasicSelect defaultValue="" onValueChange={onValueChange} />);
    const combobox = screen.getByRole('combobox', { name: '상태' });
    combobox.focus();

    await userEvent.keyboard('{ArrowDown}');
    expect(onValueChange).toHaveBeenLastCalledWith('ACTIVE');
    await userEvent.keyboard('{End}');
    expect(onValueChange).toHaveBeenLastCalledWith('ARCHIVED');
    await userEvent.keyboard('{Home}');
    expect(onValueChange).toHaveBeenLastCalledWith('');
    await userEvent.keyboard('사');
    expect(onValueChange).toHaveBeenLastCalledWith('ACTIVE');
  });

  it('disabled면 열리지 않고, placeholder를 표시한다', async () => {
    render(
      <Select aria-label="역할" disabled placeholder="선택하세요" value="">
        <option value="ADMIN">관리자</option>
      </Select>,
    );
    const combobox = screen.getByRole('combobox', { name: '역할' });
    expect(combobox).toBeDisabled();
    expect(combobox).toHaveTextContent('선택하세요');
    await userEvent.click(combobox);
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('name이 있으면 폼 제출용 hidden 값과 required 검증을 유지한다', async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    const { container } = render(
      <form onSubmit={onSubmit}>
        <Select aria-label="역할" name="roleId" required defaultValue="">
          <option value="">선택</option>
          <option value="1">관리자</option>
        </Select>
        <button type="submit">저장</button>
      </form>,
    );
    const hidden = container.querySelector('input[name="roleId"]');
    expect(hidden).not.toBeNull();
    expect((hidden as HTMLInputElement).required).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('combobox', { name: '역할' }));
    await userEvent.click(screen.getByRole('option', { name: '관리자' }));
    expect((hidden as HTMLInputElement).value).toBe('1');

    await userEvent.click(screen.getByRole('button', { name: '저장' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(
      new FormData(container.querySelector('form') as HTMLFormElement).get(
        'roleId',
      ),
    ).toBe('1');
  });

  it('react-hook-form register 형태(name/onChange/onBlur/ref)를 받는다', async () => {
    const onChange = vi.fn();
    const onBlur = vi.fn();
    const ref = vi.fn();
    render(
      <Select
        aria-label="부서"
        name="departmentId"
        onChange={onChange}
        onBlur={onBlur}
        ref={ref}
      >
        <option value="0">(미지정)</option>
        <option value="2">개발팀</option>
      </Select>,
    );
    expect(ref).toHaveBeenCalled();
    const combobox = screen.getByRole('combobox', { name: '부서' });
    await userEvent.click(combobox);
    await userEvent.click(screen.getByRole('option', { name: '개발팀' }));
    expect(onChange.mock.calls[0][0].target).toMatchObject({
      name: 'departmentId',
      value: '2',
    });
    combobox.focus();
    await userEvent.tab();
    expect(onBlur).toHaveBeenCalled();
    expect(onBlur.mock.calls.at(-1)?.[0].target.name).toBe('departmentId');
  });

  it('숫자 value와 조건부·map 옵션을 파싱한다', async () => {
    const items = [
      { id: 10, label: '열 개' },
      { id: 20, label: '스무 개' },
    ];
    render(
      <Select aria-label="페이지당 건수" value={20}>
        {items.map((item) => (
          <option key={item.id} value={item.id}>
            {item.label}
          </option>
        ))}
        {false ? <option value="99">없음</option> : null}
      </Select>,
    );
    expect(
      screen.getByRole('combobox', { name: '페이지당 건수' }),
    ).toHaveTextContent('스무 개');
  });

  it('hidden 옵션은 목록에 보이지 않지만 선택값 표시는 유지한다', async () => {
    render(
      <Select aria-label="코드 구분" value="SYSTEM">
        <option value="GENERAL">일반</option>
        <option value="SYSTEM" hidden>
          시스템 전용
        </option>
      </Select>,
    );
    const combobox = screen.getByRole('combobox', { name: '코드 구분' });
    expect(combobox).toHaveTextContent('시스템 전용');
    await userEvent.click(combobox);
    expect(screen.getByRole('option', { name: '일반' })).toBeInTheDocument();
    expect(
      screen.queryByRole('option', { name: '시스템 전용' }),
    ).not.toBeInTheDocument();
  });

  it('감싼 label 텍스트를 접근성 이름으로 쓰고 바깥 클릭으로 닫힌다', async () => {
    render(
      <div>
        <label>
          <span>확인 상태</span>
          <Select value="ALL">
            <option value="ALL">(전체)</option>
            <option value="UNREAD">미확인</option>
          </Select>
        </label>
        <button type="button">다른 버튼</button>
      </div>,
    );
    const combobox = screen.getByRole('combobox', { name: '확인 상태' });
    await userEvent.click(combobox);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: '다른 버튼' }));
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('ref(hidden input) 값이 외부에서 바뀌면 표시값이 동기화된다', () => {
    render(
      <Select
        aria-label="부서"
        name="departmentId"
        ref={(element) => {
          if (element != null) element.value = '2';
        }}
      >
        <option value="0">(미지정)</option>
        <option value="2">개발팀</option>
      </Select>,
    );
    expect(screen.getByRole('combobox', { name: '부서' })).toHaveTextContent(
      '개발팀',
    );
  });
});
