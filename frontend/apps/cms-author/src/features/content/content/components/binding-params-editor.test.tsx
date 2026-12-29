import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import type { BindingParams } from '@/features/content/content/lib/binding-params-form';

import { BindingParamsEditor } from './binding-params-editor';

import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock(
  '@/shared/components/admin-pickers/AdminImageAssetPickerModal',
  () => ({
    AdminImageAssetPickerModal: ({
      open,
      onPick,
    }: Readonly<{
      open: boolean;
      onPick: (url: string) => void;
    }>) =>
      open ? (
        <button
          type="button"
          onClick={() =>
            onPick('/assets/1fe2f2895f8f8523ee4d35ada57a3b1a/hero.jpg')
          }
        >
          테스트 자산 선택
        </button>
      ) : null,
  }),
);

function Harness({
  bindingRef,
  initial,
}: Readonly<{ bindingRef: string; initial: BindingParams | null }>) {
  const [params, setParams] = useState<BindingParams | null>(initial);
  return (
    <>
      <BindingParamsEditor
        bindingRef={bindingRef}
        bindingParams={params}
        onChange={setParams}
      />
      <output data-testid="params">{JSON.stringify(params)}</output>
    </>
  );
}

function paramsJson(): BindingParams {
  return JSON.parse(
    screen.getByTestId('params').textContent ?? 'null',
  ) as BindingParams;
}

describe('BindingParamsEditor', () => {
  it('LANDING 히어로·CTA 폼 편집이 bindingParams에 반영된다', () => {
    render(<Harness bindingRef="LANDING" initial={{ custom: 1 }} />);
    fireEvent.change(screen.getByLabelText(/제목/), {
      target: { value: '서비스 소개' },
    });
    fireEvent.change(screen.getByLabelText(/주 버튼 문구/), {
      target: { value: '시작하기' },
    });
    // 짝 없는 CTA는 오류로 알린다
    expect(screen.getByRole('alert')).toHaveTextContent('주 버튼');
    fireEvent.change(screen.getByLabelText(/주 버튼 링크/), {
      target: { value: '/menu3' },
    });
    expect(screen.queryByRole('alert')).toBeNull();
    expect(paramsJson()).toEqual({
      custom: 1,
      title: '서비스 소개',
      ctaLabel: '시작하기',
      ctaHref: '/menu3',
    });
  });

  it('목록 템플릿은 목록 옵션만 보여 주고 pageSize를 저장한다', async () => {
    render(<Harness bindingRef="BOARD" initial={null} />);
    expect(screen.queryByLabelText(/주 버튼 문구/)).toBeNull();
    await userEvent.click(screen.getByRole('combobox', { name: '목록 형태' }));
    await userEvent.click(screen.getByRole('option', { name: '카드' }));
    fireEvent.change(screen.getByLabelText(/페이지당 개수/), {
      target: { value: '10' },
    });
    await userEvent.click(screen.getByRole('combobox', { name: '목록 검색' }));
    await userEvent.click(screen.getByRole('option', { name: '숨기기' }));
    expect(paramsJson()).toEqual({
      listStyle: 'card',
      pageSize: 10,
      showSearch: false,
    });
  });

  it('홈 히어로 문구·CTA·이미지가 bindingParams에 반영된다', () => {
    render(<Harness bindingRef="HOME_MAIN" initial={{ title: 'SUNSET CMS' }} />);
    fireEvent.change(screen.getByLabelText(/^제목/), {
      target: { value: '우리 회사 CMS' },
    });
    fireEvent.change(screen.getByLabelText(/부제목/), {
      target: { value: '한 흐름으로 관리하세요' },
    });
    fireEvent.change(screen.getByLabelText(/주 버튼 문구/), {
      target: { value: '가이드 보기' },
    });
    fireEvent.change(screen.getByLabelText(/주 버튼 링크/), {
      target: { value: '/menu3' },
    });
    fireEvent.click(screen.getByRole('button', { name: /자산에서 선택/ }));
    fireEvent.click(screen.getByRole('button', { name: '테스트 자산 선택' }));
    expect(paramsJson()).toMatchObject({
      title: '우리 회사 CMS',
      subtitle: '한 흐름으로 관리하세요',
      ctaLabel: '가이드 보기',
      ctaHref: '/menu3',
      heroImageUrl: '/assets/1fe2f2895f8f8523ee4d35ada57a3b1a/hero.jpg',
    });
    // 미리보기는 Author 경로로 바꿔 표시한다.
    expect(screen.getByAltText('히어로 이미지 미리보기')).toHaveAttribute(
      'src',
      '/asset/admin/1fe2f2895f8f8523ee4d35ada57a3b1a/hero.jpg',
    );
    fireEvent.click(screen.getByRole('button', { name: '이미지 지우기' }));
    expect(paramsJson().heroImageUrl).toBeUndefined();
  });

  it('홈 섹션 순서 변경·숨기기가 sections에 반영된다', () => {
    render(<Harness bindingRef="HOME_MAIN" initial={null} />);
    fireEvent.click(screen.getByLabelText('히어로 아래로'));
    expect(paramsJson().sections).toEqual([
      'quickMenu',
      'hero',
      'stats',
      'latest',
      'features',
      'cta',
    ]);
    const hideButtons = screen.getAllByRole('button', { name: '숨기기' });
    fireEvent.click(hideButtons[0]);
    expect(paramsJson().sections).not.toContain('quickMenu');
    fireEvent.click(
      screen.getByRole('button', { name: '기본 순서로 되돌리기' }),
    );
    expect(paramsJson().sections).toBeUndefined();
  });

  it('항목 추가·삭제가 배열에 반영된다', () => {
    render(<Harness bindingRef="SECTION_HUB" initial={null} />);
    fireEvent.click(screen.getByRole('button', { name: /바로가기 추가/ }));
    fireEvent.change(screen.getByLabelText(/^이름/), {
      target: { value: '예금' },
    });
    fireEvent.change(screen.getByLabelText(/^링크/), {
      target: { value: '/deposit' },
    });
    expect(paramsJson().quickLinks).toEqual([
      { label: '예금', href: '/deposit' },
    ]);
    fireEvent.click(screen.getByLabelText('바로가기 1번 삭제'));
    expect(paramsJson().quickLinks).toBeUndefined();
  });

  it('고급 JSON 적용이 폼에 반영되고 잘못된 JSON은 막는다', () => {
    render(<Harness bindingRef="LANDING" initial={{ title: '기존' }} />);
    fireEvent.click(screen.getByRole('button', { name: '고급(JSON) 편집' }));
    const textarea = screen.getByLabelText(/binding_params JSON/);
    expect((textarea as HTMLTextAreaElement).value).toContain('기존');
    fireEvent.change(textarea, { target: { value: '{broken' } });
    fireEvent.click(screen.getByRole('button', { name: 'JSON 적용' }));
    expect(screen.getByRole('alert')).toHaveTextContent('JSON');
    fireEvent.change(textarea, {
      target: { value: '{"title":"JSON 제목","custom":true}' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'JSON 적용' }));
    expect(screen.getByLabelText(/제목/)).toHaveValue('JSON 제목');
    expect(paramsJson()).toEqual({ title: 'JSON 제목', custom: true });
  });

  it('알 수 없는 화면 키는 JSON 안내만 보여 준다', () => {
    render(<Harness bindingRef="LEGACY_X" initial={null} />);
    expect(screen.getByText(/전용 설정 폼이 없습니다/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: '고급(JSON) 편집' }),
    ).toBeInTheDocument();
  });
});
