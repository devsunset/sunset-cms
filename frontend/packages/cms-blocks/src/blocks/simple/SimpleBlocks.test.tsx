import { describe, expect, it, vi } from 'vitest';

import { sunsetBlockRootProps } from '../../publish/block-root';
import { createDefaultBlock, listBlockDefinitions, parseSerializedBlock } from '../../registry';
import { StudioImageAssetPickerContext } from '../../StudioImageAssetPickerContext';
import {
  parseSimpleBlockData,
  safeHref,
  SIMPLE_BLOCK_DEFINITIONS,
  validateSimpleBlockData,
} from './definitions';
import { applyPickedAsset, createSimpleBlockEditor } from './Editor';
import { SimpleBlockContent } from './View';

import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

describe('단순 블록 컴포넌트', () => {
  it('16종이 팔레트 정의에 등록된다', () => {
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
    ['QUICK_LINKS', { title: '자주 찾는 메뉴', items: '계좌 조회 | 잔액 확인 | /accounts\n이체 | 송금하기 |' }, '계좌 조회'],
    ['STATS', { title: '주요 지표', items: '총자산 | 1,240억 원 | 전년 대비 +8.2%' }, '1,240억 원'],
    ['NOTICE_LIST', { title: '공지사항', items: '시스템 점검 안내 | 2026-12-30 | /notice/1' }, '시스템 점검 안내'],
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
      ['QUICK_LINKS', { title: '', items: '계좌 조회 | 잔액 확인 | /accounts' }, 'section.sunset-block-quick-links'],
      ['STATS', { title: '', items: '총자산 | 1,240억 원 |' }, 'section.sunset-block-stats'],
      ['NOTICE_LIST', { title: '공지사항', items: '점검 안내 | 2026-12-30 |' }, 'section.sunset-block-notice-list'],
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

  it('빠른 메뉴는 링크 타일과 비링크 타일을 구분하고 위험한 링크는 타일로만 표시한다', () => {
    const { container } = render(
      <SimpleBlockContent
        type="QUICK_LINKS"
        data={parseSimpleBlockData('QUICK_LINKS', {
          title: '',
          items:
            '계좌 조회 | 잔액 확인 | /accounts\n이체 | 송금하기 |\n외부 안내 | 새 창 | https://example.org\n위험 | 차단 | javascript:alert(1)',
        })}
      />,
    );
    expect(screen.getByRole('link', { name: /계좌 조회/ })).toHaveAttribute('href', '/accounts.html');
    expect(screen.getByRole('link', { name: /외부 안내/ })).toHaveAttribute('target', '_blank');
    expect(screen.queryByRole('link', { name: /이체/ })).toBeNull();
    expect(screen.queryByRole('link', { name: /위험/ })).toBeNull();
    expect(container.querySelectorAll('li')).toHaveLength(4);
  });

  it('지표 카드는 이름·값·보조 설명을, 공지 목록은 제목·날짜·링크를 표시한다', () => {
    render(
      <div>
        <SimpleBlockContent
          type="STATS"
          data={parseSimpleBlockData('STATS', {
            title: '주요 지표',
            items: '총자산 | 1,240억 원 | 전년 대비 +8.2%\n고객 수 | 320만 명 |',
          })}
        />
        <SimpleBlockContent
          type="NOTICE_LIST"
          data={parseSimpleBlockData('NOTICE_LIST', {
            title: '공지사항',
            items: '시스템 점검 안내 | 2026.12.30 | /notice/1\n약관 개정 안내 | 2026-12-20 |',
          })}
        />
      </div>,
    );
    expect(screen.getByText('총자산')).toBeInTheDocument();
    expect(screen.getByText('1,240억 원')).toBeInTheDocument();
    expect(screen.getByText('전년 대비 +8.2%')).toBeInTheDocument();
    const noticeLink = screen.getByRole('link', { name: /시스템 점검 안내/ });
    expect(noticeLink).toHaveAttribute('href', '/notice/1.html');
    // 점 구분 날짜도 ISO로 정규화해 표시한다.
    expect(screen.getByText('2026-12-30')).toHaveAttribute('datetime', '2026-12-30');
    expect(screen.queryByRole('link', { name: /약관 개정 안내/ })).toBeNull();
    expect(screen.getByText('2026-12-20')).toBeInTheDocument();
  });

  it('타이틀 배너는 큰 제목·부제목·버튼을 배너로 표시하고 제목 없이는 저장할 수 없다', () => {
    const { container } = render(
      <SimpleBlockContent
        type="TITLE_BANNER"
        data={parseSimpleBlockData('TITLE_BANNER', {
          eyebrow: '예금 · 적금',
          title: '목돈을 모으는 가장 쉬운 방법',
          subtitle: '기간과 금리를 비교해 보세요.',
          align: 'center',
          label: '상품 보기',
          href: '/menu3/blocks',
        })}
      />,
    );
    expect(
      screen.getByRole('heading', { name: '목돈을 모으는 가장 쉬운 방법' }),
    ).toBeInTheDocument();
    expect(screen.getByText('예금 · 적금')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '상품 보기' })).toHaveAttribute(
      'href',
      '/menu3/blocks.html',
    );
    expect(container.querySelector('section > div')?.className).toContain(
      'text-center',
    );
    expect(validateSimpleBlockData('TITLE_BANNER', { title: '' })).toContain(
      '큰 제목',
    );
    expect(
      validateSimpleBlockData('TITLE_BANNER', {
        title: '제목',
        image: 'javascript:alert(1)',
      }),
    ).toContain('배경 이미지');
  });

  it('위험한 링크 스킴을 차단한다', () => {
    expect(safeHref('javascript:alert(1)')).toBeNull();
    expect(safeHref('/menu3')).toBe('/menu3.html');
    expect(safeHref('https://example.org')).toBe('https://example.org');
  });
});
