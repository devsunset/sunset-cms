import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { ImageBlockEditor } from './blocks/image/Editor';
import { ImageBlockView, ImageServerView } from './blocks/image/View';
import { LayoutRowBlockEditor } from './blocks/layout/Editor';
import { LayoutRowBlockView } from './blocks/layout/View';
import { UnsupportedContentView } from './content/UnsupportedContentView';
import { ClientContentBlockRenderer } from './publish/ClientContentBlockRenderer';
import { ContentBlockRenderer } from './publish/ContentBlockRenderer';
import { RichTextView } from './publish/RichTextView';
import {
  ClearableBlockTextarea,
  ClearableBlockTextInput,
} from './shared/ClearableFields';
import { FieldErrorText, RequiredMark } from './shared/required';
import { CmsBlockEditor, CmsBlockView } from './dynamic';
import { createDefaultBlock, listBlockDefinitions } from './registry';
import { CmsBlocksRenderer } from './renderer';
import type { ImageBlockData, LayoutRowData } from './types';

import '@testing-library/jest-dom/vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const emptyImage: ImageBlockData = {
  webAssetId: null,
  mobileAssetId: null,
  webAlt: '',
  mobileAlt: '',
  webCaption: '',
  mobileCaption: '',
  webStorageUuid: null,
  mobileStorageUuid: null,
};

describe('cms-blocks render', () => {
  it('블록 정의 5종이 기본 블록을 만든다', () => {
    const defs = listBlockDefinitions();
    expect(defs.length).toBeGreaterThanOrEqual(5);
    for (const def of defs) {
      const block = createDefaultBlock(def.type);
      expect(block.type).toBe(def.type);
      expect(block.id.length).toBeGreaterThan(0);
    }
  });

  it('이미지 뷰: 빈 상태·단일·반응형·서버 뷰', () => {
    const { rerender } = render(
      <ImageBlockView blockId="i1" data={emptyImage} />,
    );
    expect(screen.getByText('이미지 자산을 지정하세요')).toBeInTheDocument();
    rerender(
      <ImageBlockView
        blockId="i1"
        data={{
          ...emptyImage,
          webAssetId: 7,
          webAlt: '웹 대체',
          webCaption: '웹 캡션',
        }}
      />,
    );
    expect(screen.getByRole('img', { name: '웹 대체' })).toBeInTheDocument();
    expect(screen.getByText('웹 캡션')).toBeInTheDocument();
    rerender(
      <ImageServerView
        block={{
          id: 's1',
          type: 'IMAGE',
          data: { src: '/a.png', alt: '레거시', caption: '설명' },
        }}
      />,
    );
    expect(screen.getByRole('img', { name: '레거시' })).toHaveAttribute(
      'src',
      '/a.png',
    );
    rerender(<ImageServerView block={{ id: 's2', type: 'IMAGE', data: {} }} />);
    expect(screen.getByText('이미지 없음')).toBeInTheDocument();
  });

  it('이미지 에디터: 자산 없음 안내와 대체 텍스트 입력', async () => {
    const onChange = vi.fn();
    render(<ImageBlockEditor data={emptyImage} onChange={onChange} />);
    expect(screen.getByText('필수(웹/모바일 중 1개)')).toBeInTheDocument();
    const inputs = screen.getAllByPlaceholderText('스크린리더용 설명');
    if (inputs.length > 0) {
      await userEvent.type(inputs[0], '새 alt');
      expect(onChange).toHaveBeenCalled();
    }
  });

  it('레이아웃 에디터 선택과 뷰 인터리브 렌더링', async () => {
    const onChange = vi.fn();
    const data: LayoutRowData = {
      ratio: '1:1',
      gap: 'md',
      columns: { left: [], right: [] },
    };
    render(<LayoutRowBlockEditor data={data} onChange={onChange} />);
    await userEvent.click(screen.getByLabelText('열 비율'));
    await userEvent.click(await screen.findByRole('option', { name: /1:2/ }));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ ratio: '1:2' }),
    );

    const heading = createDefaultBlock(listBlockDefinitions()[0].type);
    render(
      <LayoutRowBlockView
        blockId="l1"
        data={{ ...data, columns: { left: [heading], right: [] } }}
      />,
    );
    expect(screen.getByLabelText('행 레이아웃')).toBeInTheDocument();
  });

  it('동적 뷰/에디터와 렌더러가 블록을 불러와 표시한다', async () => {
    const headingDef = listBlockDefinitions().find((d) =>
      d.type.toLowerCase().includes('heading'),
    );
    expect(headingDef).toBeDefined();
    const block = createDefaultBlock(headingDef!.type);
    render(
      <CmsBlocksRenderer blocks={[block]} emptyFallback={<p>비어 있음</p>} />,
    );
    await waitFor(() =>
      expect(screen.getByRole('heading')).toBeInTheDocument(),
    );

    const { rerender } = render(
      <CmsBlocksRenderer blocks={[]} emptyFallback={<p>비어 있음</p>} />,
    );
    expect(screen.getByText('비어 있음')).toBeInTheDocument();
    rerender(<CmsBlockView block={block} />);
    await waitFor(() =>
      expect(screen.getAllByRole('heading').length).toBeGreaterThan(0),
    );

    const onChange = vi.fn();
    render(
      <CmsBlockEditor
        block={block}
        draftData={block.data}
        onChange={onChange}
      />,
    );
    await waitFor(() =>
      expect(screen.getAllByRole('textbox').length).toBeGreaterThan(0),
    );
  });

  it('알 수 없는 블록은 missingFallback을 표시한다', () => {
    render(
      <CmsBlockView
        block={{ id: 'x', type: 'UNKNOWN_X', data: {} }}
        missingFallback={<p>없는 블록</p>}
      />,
    );
    expect(screen.getByText('없는 블록')).toBeInTheDocument();
    render(
      <UnsupportedContentView block={{ id: 'u', type: 'FOO', data: {} }} />,
    );
    expect(screen.getByText(/지원되지 않는 블록/)).toBeInTheDocument();
  });

  it('지우기 필드는 지우기 버튼이 하나만 있고 동작한다', async () => {
    function Harness() {
      const [v, setV] = useState('값');
      const [t, setT] = useState('긴 값');
      return (
        <div>
          <ClearableBlockTextInput
            value={v}
            onValueChange={setV}
            clearLabel="제목 지우기"
          />
          <ClearableBlockTextarea
            value={t}
            onValueChange={setT}
            clearLabel="본문 지우기"
          />
        </div>
      );
    }
    render(<Harness />);
    expect(screen.getAllByRole('button', { name: /지우기/ })).toHaveLength(2);
    await userEvent.click(screen.getByRole('button', { name: '제목 지우기' }));
    expect(screen.queryByRole('button', { name: '제목 지우기' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: '본문 지우기' }));
    expect(screen.queryByRole('button', { name: '본문 지우기' })).toBeNull();
  });

  it('필수 표시·오류 문구·리치텍스트 뷰·발행 렌더러', async () => {
    render(
      <div>
        <RequiredMark />
        <FieldErrorText>필수 입력입니다</FieldErrorText>
        <RichTextView html="<p>본문 <strong>강조</strong></p><script>alert(1)</script>" />
      </div>,
    );
    expect(screen.getByText('필수')).toBeInTheDocument();
    expect(screen.getByText('필수 입력입니다')).toBeInTheDocument();
    expect(screen.getByText(/본문/)).toBeInTheDocument();
    expect(document.querySelector('script')).toBeNull();

    const block = {
      id: 'b1',
      type: 'HEADING',
      data: { text: '발행 제목', level: 2 },
    };
    const serverNode = await ContentBlockRenderer({ blocks: [block] });
    const { container } = render(
      <div>
        {serverNode}
        <ClientContentBlockRenderer blocks={[block]} />
      </div>,
    );
    await waitFor(() => expect(container.textContent).toContain('발행 제목'));
  });
});
