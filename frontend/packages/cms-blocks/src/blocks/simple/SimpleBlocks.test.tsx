import { describe, expect, it, vi } from 'vitest';

import { sunsetBlockRootProps } from '../../publish/block-root';
import { createDefaultBlock, listBlockDefinitions, parseSerializedBlock } from '../../registry';
import { StudioImageAssetPickerContext } from '../../StudioImageAssetPickerContext';
import { parseSimpleBlockData, safeHref, SIMPLE_BLOCK_DEFINITIONS } from './definitions';
import { applyPickedAsset, createSimpleBlockEditor } from './Editor';
import { SimpleBlockContent } from './View';

import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

describe('단순 블록 컴포넌트', () => {
  it('12종이 팔레트 정의에 등록된다', () => {
    const types = listBlockDefinitions().map((d) => d.type);
    for (const def of SIMPLE_BLOCK_DEFINITIONS) {
      expect(types).toContain(def.type);
      expect(createDefaultBlock(def.type).type).toBe(def.type);
      expect(parseSerializedBlock({ id: 'x', type: def.type, data: def.defaults })?.type).toBe(def.type);
    }
  });

  it.each([
    ['GALLERY', { title: '사진', items: '/a.jpg | 첫 사진\n/b.jpg | 둘째' }, '사진'],
    ['TABLE', { title: '요금', rows: '구분 | 금액\n기본 | 100' }, '금액'],
    ['LIST', { style: 'number', items: '하나\n둘' }, '하나'],
    ['CTA', { title: '시작', text: '설명', label: '신청하기', href: '/menu3' }, '신청하기'],
    ['CARD', { title: '카드제목', text: '본문', label: '보기', href: '/' }, '카드제목'],
    ['ACCORDION', { items: '질문인가요 | 답변입니다' }, '질문인가요'],
    ['TABS', { items: '개요 | 개요 본문' }, '개요 본문'],
    ['CODE', { language: 'bash', code: 'npm run dev' }, 'npm run dev'],
    ['FILE_DOWNLOAD', { label: '안내문.pdf', href: '/files/a.pdf', description: '' }, '안내문.pdf'],
    ['BANNER', { title: '공지', text: '점검 안내', label: '', href: '', tone: 'notice' }, '점검 안내'],
  ] as const)('%s 블록이 공개 화면에 렌더링된다', (type, data, expected) => {
    render(<SimpleBlockContent type={type} data={parseSimpleBlockData(type, data)} />);
    expect(screen.getByText((content) => content.includes(expected))).toBeInTheDocument();
  });

  it('동영상은 YouTube 주소를 임베드로, 구분선은 separator로 렌더링한다', () => {
    const { container } = render(
      <SimpleBlockContent type="VIDEO" data={parseSimpleBlockData('VIDEO', { title: '소개 영상', url: 'https://www.youtube.com/watch?v=abcdefghijk', caption: '' })} />,
    );
    expect(container.querySelector('iframe')?.getAttribute('src')).toContain('youtube-nocookie.com/embed/abcdefghijk');
    render(<SimpleBlockContent type="DIVIDER" data={{ label: '다음' }} />);
    expect(screen.getByRole('separator')).toBeInTheDocument();
  });

  it('테마 키는 래퍼가 아니라 실제 루트 요소에 붙는다(이중 테두리 방지)', () => {
    const cases = [
      ['CARD', { title: '카드', text: '본문', label: '', href: '' }, 'article.sunset-block-card'],
      ['CTA', { title: '시작', text: '설명', label: '', href: '' }, 'section.sunset-block-cta'],
      ['TABLE', { title: '요금', rows: '구분 | 금액\n기본 | 100' }, 'figure.sunset-block-table'],
      ['ACCORDION', { items: '질문 | 답변' }, 'div.sunset-block-accordion'],
    ] as const;
    for (const [type, data, selector] of cases) {
      const { container, unmount } = render(
        <SimpleBlockContent type={type} data={parseSimpleBlockData(type, data)} rootProps={sunsetBlockRootProps(type)} />,
      );
      const root = container.querySelector(selector);
      expect(root, type).not.toBeNull();
      expect(root?.getAttribute('data-sunset-block')).toBe(type);
      expect(container.querySelectorAll(`[data-sunset-block="${type}"]`)).toHaveLength(1);
      unmount();
    }
  });

  it('편집기 입력이 onChange로 반영된다', () => {
    const onChange = vi.fn();
    const Editor = createSimpleBlockEditor('CTA');
    render(<Editor data={parseSimpleBlockData('CTA', {})} onChange={onChange} />);
    fireEvent.change(screen.getByPlaceholderText('제목을 입력하세요'), { target: { value: '새 제목' } });
    expect(onChange).toHaveBeenCalledWith(expect.objectContaining({ title: '새 제목' }));
  });

  it('갤러리·동영상·파일 필드에 DAM 자산 선택 설정이 있다', () => {
    const pickOf = (type: string, key: string) =>
      SIMPLE_BLOCK_DEFINITIONS.find((d) => d.type === type)?.fields.find((f) => f.key === key)
        ?.assetPick;
    expect(pickOf('GALLERY', 'items')).toEqual({ kind: 'image', mode: 'append-line' });
    expect(pickOf('VIDEO', 'url')).toEqual({ kind: 'video', mode: 'replace' });
    expect(pickOf('FILE_DOWNLOAD', 'href')).toEqual({
      kind: 'file',
      mode: 'replace',
      fillLabelKey: 'label',
    });
  });

  it('선택한 자산을 갤러리 줄 추가·동영상 주소 교체·파일 이름 채움으로 반영한다', () => {
    const galleryField = SIMPLE_BLOCK_DEFINITIONS.find((d) => d.type === 'GALLERY')!.fields[1];
    expect(
      applyPickedAsset(
        { title: '', items: '/a.jpg | 첫 사진' },
        galleryField,
        { id: 1, publishUrl: '/assets/abc/b.jpg', name: '둘째', altText: '둘째 사진' },
        '',
      ).items,
    ).toBe('/a.jpg | 첫 사진\n/assets/abc/b.jpg | 둘째 사진');

    const fileField = SIMPLE_BLOCK_DEFINITIONS.find((d) => d.type === 'FILE_DOWNLOAD')!.fields[1];
    expect(
      applyPickedAsset(
        { label: '파일 다운로드', href: '', description: '' },
        fileField,
        { id: 2, publishUrl: '/assets/abc/guide.pdf', name: '안내문.pdf', altText: '' },
        '파일 다운로드',
      ),
    ).toEqual({ label: '안내문.pdf', href: '/assets/abc/guide.pdf', description: '' });
    // 사용자가 직접 쓴 파일 이름은 덮어쓰지 않는다.
    expect(
      applyPickedAsset(
        { label: '내 안내문', href: '', description: '' },
        fileField,
        { id: 2, publishUrl: '/assets/abc/guide.pdf', name: '안내문.pdf', altText: '' },
        '파일 다운로드',
      ).label,
    ).toBe('내 안내문');
  });

  it('자산 선택 버튼을 누르면 선택한 동영상 자산 주소가 채워진다', async () => {
    const onChange = vi.fn();
    const pickAsset = vi.fn(async () => ({
      id: 3,
      publishUrl: '/assets/abc/intro.mp4',
      name: '소개 영상',
      altText: '',
    }));
    const Editor = createSimpleBlockEditor('VIDEO');
    render(
      <StudioImageAssetPickerContext.Provider
        value={{ pickImageAsset: async () => null, pickAsset }}
      >
        <Editor data={parseSimpleBlockData('VIDEO', {})} onChange={onChange} />
      </StudioImageAssetPickerContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: '동영상 자산에서 선택' }));
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({ url: '/assets/abc/intro.mp4' }),
      );
    });
    expect(pickAsset).toHaveBeenCalledWith('video');
  });

  it('위험한 링크 스킴을 차단한다', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('/menu3')).toBe('/menu3');
    expect(safeHref('https://example.org')).toBe('https://example.org');
  });
});
