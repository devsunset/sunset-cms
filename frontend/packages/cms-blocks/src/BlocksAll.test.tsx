import { describe, expect, it, vi } from 'vitest';

import {
  parseSimpleBlockData,
  safeHref,
  safeMediaUrl,
  SIMPLE_BLOCK_DEFINITIONS,
  validateSimpleBlockData,
  videoEmbedUrl,
} from './blocks/simple/definitions';
import { createSimpleBlockEditor } from './blocks/simple/Editor';
import { SimpleBlockContent } from './blocks/simple/View';
import { parseBlocksFromMetadata } from './content/parse-metadata';
import { BLOCK_MANIFESTS } from './generated/manifests';
import { ContentArticleView } from './publish/ContentArticleView';
import { ContentBlockRenderer } from './publish/ContentBlockRenderer';
import { studioBlockToContentBlockForPreview } from './preview';
import {
  createDefaultBlock,
  duplicateStudioBlock,
  getBlockDefinition,
  listBlockDefinitions,
  parseSerializedBlock,
} from './registry';
import {
  parseStudioBlocksFromMetadata,
  withStudioBlocksInMetadata,
} from './validators';

import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const EXPECTED_TYPES = [
  'ACCORDION',
  'BANNER',
  'CARD',
  'CODE',
  'CTA',
  'DIVIDER',
  'FILE_DOWNLOAD',
  'GALLERY',
  'HEADING',
  'IMAGE',
  'LAYOUT_ROW',
  'LIST',
  'NOTICE_LIST',
  'QUICK_LINKS',
  'QUOTE',
  'RICH_TEXT',
  'STATS',
  'TABLE',
  'TABS',
  'TITLE_BANNER',
  'VIDEO',
] as const;

/** 스튜디오 저장 형식 샘플(타입별)과 공개 화면에서 보여야 하는 문구 */
const SAMPLES: Record<
  string,
  { data: Record<string, unknown>; visible: string }
> = {
  HEADING: {
    data: { text: '샘플 제목', level: 3, align: 'center', variant: 'accent' },
    visible: '샘플 제목',
  },
  RICH_TEXT: {
    data: { html: '<p>샘플 본문 <strong>강조</strong></p>' },
    visible: '샘플 본문',
  },
  IMAGE: {
    data: {
      webAssetId: 11,
      mobileAssetId: null,
      webAlt: '샘플 이미지 대체',
      mobileAlt: '',
      webCaption: '샘플 캡션',
      mobileCaption: '',
      webStorageUuid: 'a'.repeat(32),
      mobileStorageUuid: null,
      webPublishResource: 'sample.png',
      mobilePublishResource: null,
    },
    visible: '샘플 캡션',
  },
  QUOTE: {
    data: {
      quote: '샘플 인용문',
      cite: '샘플 출처',
      align: 'center',
      variant: 'emphasis',
    },
    visible: '샘플 인용문',
  },
  LAYOUT_ROW: {
    data: {
      ratio: '1:2',
      gap: 'lg',
      columns: {
        left: [
          {
            id: 'lay-l',
            type: 'HEADING',
            data: {
              text: '왼쪽 제목',
              level: 3,
              align: 'left',
              variant: 'default',
            },
          },
        ],
        right: [
          {
            id: 'lay-r',
            type: 'RICH_TEXT',
            data: { html: '<p>오른쪽 본문</p>' },
          },
        ],
      },
    },
    visible: '오른쪽 본문',
  },
  GALLERY: {
    data: {
      title: '샘플 갤러리',
      items: '/a.jpg | 첫 사진\n/b.jpg | 둘째 사진',
    },
    visible: '샘플 갤러리',
  },
  VIDEO: {
    data: {
      title: '샘플 영상',
      url: 'https://www.youtube.com/watch?v=abcdefghijk',
      caption: '영상 설명',
    },
    visible: '영상 설명',
  },
  TABLE: {
    data: { title: '샘플 표', rows: '구분 | 금액\n기본 | 100' },
    visible: '금액',
  },
  LIST: {
    data: { style: 'check', items: '첫 항목\n둘째 항목' },
    visible: '첫 항목',
  },
  CTA: {
    data: {
      title: '샘플 CTA',
      text: '설명',
      label: '신청하기',
      href: '/menu3',
    },
    visible: '신청하기',
  },
  CARD: {
    data: { title: '샘플 카드', text: '카드 본문', label: '보기', href: '/' },
    visible: '샘플 카드',
  },
  ACCORDION: {
    data: { items: '질문인가요 | 답변입니다' },
    visible: '질문인가요',
  },
  TABS: {
    data: { items: '개요 | 개요 본문\n상세 | 상세 본문' },
    visible: '개요 본문',
  },
  DIVIDER: { data: { label: '구분 문구' }, visible: '구분 문구' },
  CODE: {
    data: { language: 'bash', code: 'npm run dev' },
    visible: 'npm run dev',
  },
  FILE_DOWNLOAD: {
    data: {
      label: '안내문.pdf',
      href: '/files/a.pdf',
      description: '파일 설명',
    },
    visible: '안내문.pdf',
  },
  BANNER: {
    data: {
      title: '샘플 배너',
      text: '배너 본문',
      label: '',
      href: '',
      tone: 'notice',
    },
    visible: '배너 본문',
  },
  QUICK_LINKS: {
    data: {
      title: '자주 찾는 메뉴',
      items: '계좌 조회 | 잔액 확인 | /accounts\n이체 | 송금하기 |',
    },
    visible: '계좌 조회',
  },
  STATS: {
    data: {
      title: '주요 지표',
      items: '총자산 | 1,240억 원 | 전년 대비 +8.2%\n고객 수 | 320만 명 |',
    },
    visible: '1,240억 원',
  },
  NOTICE_LIST: {
    data: {
      title: '공지사항',
      items:
        '시스템 점검 안내 | 2026-12-30 | /notice/1\n약관 개정 안내 | 2026-12-20 |',
    },
    visible: '시스템 점검 안내',
  },
  TITLE_BANNER: {
    data: {
      eyebrow: '예금 · 적금',
      title: '목돈을 모으는 가장 쉬운 방법',
      subtitle: '기간과 금리, 우대 조건을 한눈에 비교해 보세요.',
      image: '',
      align: 'left',
      label: '상품 보기',
      href: '/menu3/blocks',
    },
    visible: '목돈을 모으는 가장 쉬운 방법',
  },
};

const SAMPLE_MAP = new Map(Object.entries(SAMPLES));
function sampleOf(type: string): {
  data: Record<string, unknown>;
  visible: string;
} {
  const sample = SAMPLE_MAP.get(type);
  if (sample == null) throw new Error(`샘플 없음: ${type}`);
  return sample;
}

describe('블록 컴포넌트 21종 전수', () => {
  it('매니페스트와 팔레트 정의가 정확히 21종이다', () => {
    expect(BLOCK_MANIFESTS.map((m) => m.type).sort()).toEqual(
      [...EXPECTED_TYPES].sort(),
    );
    const defs = listBlockDefinitions();
    expect(defs.map((d) => d.type).sort()).toEqual([...EXPECTED_TYPES].sort());
    for (const def of defs) {
      expect(def.label.trim().length).toBeGreaterThan(0);
      expect(def.description.trim().length).toBeGreaterThan(0);
    }
  });

  it.each(EXPECTED_TYPES)(
    '%s: 삽입 기본값·파싱 왕복·복제가 동작한다',
    (type) => {
      const created = createDefaultBlock(type);
      expect(created.type).toBe(type);
      expect(created.id.length).toBeGreaterThan(0);

      const sample = { id: `sample-${type}`, type, data: sampleOf(type).data };
      const parsed = parseSerializedBlock(sample);
      expect(parsed?.type).toBe(type);
      // 파싱 결과를 다시 파싱해도 같은 데이터(저장→불러오기 왕복 안정)
      expect(parseSerializedBlock(parsed)?.data).toEqual(parsed?.data);

      const copy = duplicateStudioBlock(parsed!);
      expect(copy.id).not.toBe(parsed!.id);
      if (type === 'LAYOUT_ROW') {
        const copyCols = (copy.data as any).columns;
        const origCols = (parsed!.data as any).columns;
        expect(copyCols.left[0].id).not.toBe(origCols.left[0].id);
        expect(copyCols.right[0].id).not.toBe(origCols.right[0].id);
        expect(copyCols.left[0].data).toEqual(origCols.left[0].data);
        expect(copyCols.right[0].data).toEqual(origCols.right[0].data);
      } else {
        expect(copy.data).toEqual(parsed!.data);
      }
    },
  );

  it.each(EXPECTED_TYPES)(
    '%s: 스튜디오 뷰가 샘플 데이터를 표시한다',
    async (type) => {
      const def = getBlockDefinition(type)!;
      const View = await def.loadView();
      const parsed = parseSerializedBlock({
        id: 'v1',
        type,
        data: sampleOf(type).data,
      })!;
      const { container } = render(
        <View blockId="v1" data={parsed.data as never} />,
      );
      if (type === 'DIVIDER') {
        expect(screen.getByRole('separator')).toBeInTheDocument();
      } else if (type === 'IMAGE') {
        expect(
          screen.getByRole('img', { name: '샘플 이미지 대체' }),
        ).toBeInTheDocument();
      } else if (type === 'LAYOUT_ROW') {
        // 자식 블록은 동적 로딩이라 표시될 때까지 기다린다.
        await waitFor(() =>
          expect(container.textContent).toContain('왼쪽 제목'),
        );
        await waitFor(() =>
          expect(container.textContent).toContain('오른쪽 본문'),
        );
      } else {
        expect(container.textContent).toContain(sampleOf(type).visible);
      }
    },
  );

  it('21종 전부 저장 형식 그대로 공개 렌더링에 보인다', async () => {
    const studioBlocks = EXPECTED_TYPES.map((type) =>
      parseSerializedBlock({
        id: `pub-${type}`,
        type,
        data: sampleOf(type).data,
      })!,
    );
    // 실제 저장 경로(withStudioBlocksInMetadata) → 공개 파싱 → 서버 렌더러
    const metadata = withStudioBlocksInMetadata({ page: {} }, studioBlocks);
    const parsed = parseBlocksFromMetadata(metadata);
    expect(parsed).toHaveLength(21);
    const node = await ContentBlockRenderer({ blocks: parsed! });
    const { container } = render(<div>{node}</div>);
    for (const type of EXPECTED_TYPES) {
      if (type === 'DIVIDER') continue;
      expect(container.textContent, type).toContain(sampleOf(type).visible);
    }
    expect(container.textContent).toContain('왼쪽 제목');
    expect(screen.getByRole('separator')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: '샘플 이미지 대체' }),
    ).toHaveAttribute('src', `/assets/${'a'.repeat(32)}/sample.png`);
  });

  it('레이아웃 columns만 저장된 기존 데이터도 공개 화면에 자식이 보인다', async () => {
    const metadata = {
      blocks: [
        {
          id: 'old-layout',
          type: 'LAYOUT_ROW',
          data: {
            ratio: '1:1',
            gap: 'md',
            columns: {
              left: [
                {
                  id: 'ol',
                  type: 'HEADING',
                  data: { text: '기존 왼쪽', level: 3 },
                },
              ],
              right: [
                {
                  id: 'or',
                  type: 'QUOTE',
                  data: { quote: '기존 오른쪽 인용', cite: '' },
                },
              ],
            },
          },
        },
      ],
    };
    const parsed = parseBlocksFromMetadata(metadata);
    const node = await ContentBlockRenderer({ blocks: parsed! });
    const { container } = render(<div>{node}</div>);
    expect(container.textContent).toContain('기존 왼쪽');
    expect(container.textContent).toContain('기존 오른쪽 인용');
  });

  it('저장 시 레이아웃 children과 중첩 인용 text가 함께 기록된다', () => {
    const layout = parseSerializedBlock({
      id: 'lay',
      type: 'LAYOUT_ROW',
      data: {
        ratio: '1:1',
        gap: 'md',
        columns: {
          left: [
            {
              id: 'q1',
              type: 'QUOTE',
              data: {
                quote: '중첩 인용',
                cite: '',
                align: 'left',
                variant: 'default',
              },
            },
          ],
          right: [],
        },
      },
    })!;
    const metadata = withStudioBlocksInMetadata({}, [layout]);
    const saved = (metadata.blocks as any[])[0];
    expect(saved.data.children).toHaveLength(1);
    expect(saved.data.children[0].data.text).toBe('중첩 인용');
    expect(saved.data.columns.left[0].data.text).toBe('중첩 인용');
  });

  it('스튜디오가 모르는 블록은 저장 후에도 원래 자리를 유지한다', () => {
    const prev = {
      blocks: [
        { id: 'u1', type: 'AI_SUMMARY', data: { title: '요약' } },
        { id: 'h1', type: 'HEADING', data: { text: '옛 제목', level: 2 } },
      ],
    };
    const next = parseSerializedBlock({
      id: 'h1',
      type: 'HEADING',
      data: { text: '새 제목', level: 2 },
    })!;
    const metadata = withStudioBlocksInMetadata(prev, [next]);
    const blocks = metadata.blocks as any[];
    expect(blocks.map((b) => b.id)).toEqual(['u1', 'h1']);
    expect(blocks[1].data.text).toBe('새 제목');
  });

  it('불러올 때 중복 id(중첩 포함)는 새 id로 교체되어 블록이 사라지지 않는다', () => {
    const { blocks, ignoredCount } = parseStudioBlocksFromMetadata({
      blocks: [
        { id: 'dup', type: 'HEADING', data: { text: '하나', level: 2 } },
        {
          id: 'lay',
          type: 'LAYOUT_ROW',
          data: {
            ratio: '1:1',
            gap: 'md',
            columns: {
              left: [
                { id: 'dup', type: 'HEADING', data: { text: '둘', level: 3 } },
              ],
              right: [
                { id: 'lay', type: 'RICH_TEXT', data: { html: '<p>셋</p>' } },
              ],
            },
          },
        },
      ],
    });
    expect(ignoredCount).toBe(0);
    const ids = [
      blocks[0].id,
      blocks[1].id,
      (blocks[1].data as any).columns.left[0].id,
      (blocks[1].data as any).columns.right[0].id,
    ];
    expect(new Set(ids).size).toBe(4);
  });

  it('제목·인용 미리보기 변환이 정렬·스타일 설정을 유지한다', () => {
    const heading = studioBlockToContentBlockForPreview({
      id: 'h',
      type: 'HEADING',
      data: { text: '제목', level: 3, align: 'right', variant: 'accent' },
    });
    expect(heading.data).toMatchObject({ align: 'right', variant: 'accent' });
    const quote = studioBlockToContentBlockForPreview({
      id: 'q',
      type: 'QUOTE',
      data: {
        quote: '인용',
        cite: '출처',
        align: 'center',
        variant: 'emphasis',
      },
    });
    expect(quote.data).toMatchObject({
      align: 'center',
      variant: 'emphasis',
      cite: '출처',
    });
  });
});

describe('단순 블록 편집기 전수', () => {
  it.each(SIMPLE_BLOCK_DEFINITIONS.map((d) => d.type))(
    '%s: 모든 필드가 편집기에 있고 첫 필드 변경이 반영된다',
    async (type) => {
      const def = SIMPLE_BLOCK_DEFINITIONS.find((d) => d.type === type)!;
      const Editor = createSimpleBlockEditor(type);
      const onChange = vi.fn();
      const { container } = render(
        <Editor
          data={parseSimpleBlockData(type, sampleOf(type).data)}
          onChange={onChange}
        />,
      );
      for (const field of def.fields) {
        expect(
          screen.getByText(field.label),
          `${type}.${field.key}`,
        ).toBeInTheDocument();
      }
      const first = def.fields[0];
      if (first.kind === 'select') {
        const next = (first.options ?? []).find(
          (o) => o.value !== Reflect.get(sampleOf(type).data, first.key),
        )!;
        await userEvent.click(screen.getByLabelText(first.label));
        await userEvent.click(
          await screen.findByRole('option', { name: next.label }),
        );
        expect(onChange).toHaveBeenCalledWith(
          expect.objectContaining({ [first.key]: next.value }),
        );
        return;
      }
      const control = container.querySelector('input, textarea');
      expect(control).not.toBeNull();
      fireEvent.change(control!, { target: { value: '변경된 값' } });
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({ [first.key]: '변경된 값' }),
      );
    },
  );

  it('선택 필드의 허용되지 않은 값은 기본값으로 교정된다', () => {
    expect(
      parseSimpleBlockData('LIST', { style: 'neon', items: 'x' }).style,
    ).toBe('bullet');
    expect(parseSimpleBlockData('BANNER', { tone: 'neon' }).tone).toBe('info');
  });
});

describe('블록 검증(반쪽 저장 방지)', () => {
  it.each([
    ['GALLERY', { items: '' }],
    ['GALLERY', { items: 'javascript:alert(1) | x' }],
    ['VIDEO', { url: '' }],
    ['VIDEO', { url: 'javascript:alert(1)' }],
    ['TABLE', { rows: '' }],
    ['LIST', { items: '' }],
    ['CTA', { title: '제목', label: '보기', href: 'javascript:alert(1)' }],
    ['CTA', { title: '제목', label: '', href: '' }],
    ['CARD', { title: '제목', label: '보기', href: '' }],
    ['ACCORDION', { items: '질문만' }],
    ['TABS', { items: '이름만' }],
    ['CODE', { code: '' }],
    ['FILE_DOWNLOAD', { label: '파일', href: '' }],
    ['BANNER', { title: '', text: '' }],
    ['QUICK_LINKS', { items: '' }],
    ['QUICK_LINKS', { items: ' | 설명만 | /accounts' }],
    ['QUICK_LINKS', { items: '계좌 조회 | 잔액 확인 | javascript:alert(1)' }],
    ['STATS', { items: '' }],
    ['STATS', { items: '총자산 |  | 보조 설명' }],
    ['NOTICE_LIST', { items: '' }],
    ['NOTICE_LIST', { items: '점검 안내 | 2026-13-40 | /notice/1' }],
    ['NOTICE_LIST', { items: '점검 안내 | 2026-12-30 | javascript:alert(1)' }],
  ] as const)('%s 잘못된 데이터는 검증 오류를 낸다', (type, data) => {
    expect(validateSimpleBlockData(type, data)).not.toBeNull();
    expect(
      getBlockDefinition(type)?.validateData?.(
        parseSimpleBlockData(type, data),
      ),
    ).not.toBeNull();
  });

  it.each(EXPECTED_TYPES)('%s 샘플 데이터는 검증을 통과한다', (type) => {
    const def = getBlockDefinition(type)!;
    const parsed = parseSerializedBlock({
      id: 'v',
      type,
      data: sampleOf(type).data,
    })!;
    expect(def.validateData?.(parsed.data as never) ?? null).toBeNull();
  });

  it('이미지 자산 메타가 확인되지 않으면 저장이 막힌다', () => {
    const def = getBlockDefinition('IMAGE')!;
    const incomplete = parseSerializedBlock({
      id: 'i',
      type: 'IMAGE',
      data: { webAssetId: 5, webStorageUuid: null, webPublishResource: null },
    })!;
    expect(def.validateData?.(incomplete.data as never)).toContain('확인 중');
  });

  it('빈 제목·인용·본문은 검증을 통과하지 못한다', () => {
    expect(
      getBlockDefinition('HEADING')?.validateData?.({
        text: ' ',
        level: 2,
        align: 'left',
        variant: 'default',
      } as never),
    ).not.toBeNull();
    expect(
      getBlockDefinition('QUOTE')?.validateData?.({
        quote: '',
        cite: '',
        align: 'left',
        variant: 'default',
      } as never),
    ).not.toBeNull();
    expect(
      getBlockDefinition('RICH_TEXT')?.validateData?.({
        html: '<p></p>',
      } as never),
    ).not.toBeNull();
  });
});

describe('단순 블록 공개 동작', () => {
  it('탭은 클릭과 방향키로 선택 패널만 보여 준다', async () => {
    render(
      <SimpleBlockContent
        type="TABS"
        data={parseSimpleBlockData('TABS', {
          items: '개요 | 개요 본문\n상세 | 상세 본문',
        })}
      />,
    );
    expect(screen.getByText('개요 본문')).toBeVisible();
    expect(screen.getByText('상세 본문')).not.toBeVisible();
    await userEvent.click(screen.getByRole('tab', { name: '상세' }));
    expect(screen.getByText('상세 본문')).toBeVisible();
    expect(screen.getByText('개요 본문')).not.toBeVisible();
    expect(screen.getByRole('tab', { name: '상세' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    fireEvent.keyDown(screen.getByRole('tab', { name: '상세' }), {
      key: 'ArrowRight',
    });
    expect(screen.getByText('개요 본문')).toBeVisible();
  });

  it('코드 복사 버튼이 클립보드에 복사한다', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(
      <SimpleBlockContent
        type="CODE"
        data={parseSimpleBlockData('CODE', {
          language: 'bash',
          code: 'npm run dev',
        })}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: '복사' }));
    expect(writeText).toHaveBeenCalledWith('npm run dev');
    expect(
      await screen.findByRole('button', { name: '복사됨' }),
    ).toBeInTheDocument();
  });

  it('배너 안내·공지·주의가 서로 다르게 표시된다', () => {
    const classes = (['info', 'notice', 'warning'] as const).map((tone) => {
      const { container, unmount } = render(
        <SimpleBlockContent
          type="BANNER"
          data={parseSimpleBlockData('BANNER', {
            title: '안내',
            text: '본문',
            tone,
          })}
        />,
      );
      const cls = container.querySelector('section')?.className ?? '';
      unmount();
      return cls;
    });
    expect(new Set(classes).size).toBe(3);
  });

  it('표 행마다 셀 수가 달라도 열 수가 맞는다', () => {
    const { container } = render(
      <SimpleBlockContent
        type="TABLE"
        data={parseSimpleBlockData('TABLE', {
          rows: '구분 | 금액 | 비고\n기본 | 100\n확장 | 200 | 설명 | 추가',
        })}
      />,
    );
    const rows = container.querySelectorAll('tr');
    expect(rows).toHaveLength(3);
    for (const row of rows) {
      expect(row.children).toHaveLength(4);
    }
  });

  it('중복된 갤러리·목록·아코디언 항목도 모두 표시된다', () => {
    const { container } = render(
      <div>
        <SimpleBlockContent
          type="GALLERY"
          data={parseSimpleBlockData('GALLERY', {
            items: '/a.jpg | 같은 사진\n/a.jpg | 같은 사진',
          })}
        />
        <SimpleBlockContent
          type="LIST"
          data={parseSimpleBlockData('LIST', { items: '같은 항목\n같은 항목' })}
        />
        <SimpleBlockContent
          type="ACCORDION"
          data={parseSimpleBlockData('ACCORDION', {
            items: '같은 질문 | 답변1\n같은 질문 | 답변2',
          })}
        />
      </div>,
    );
    expect(container.querySelectorAll('img')).toHaveLength(2);
    expect(screen.getAllByText('같은 항목')).toHaveLength(2);
    expect(container.querySelectorAll('details')).toHaveLength(2);
  });

  it('위험한 주소는 링크·이미지·동영상에서 차단된다', () => {
    expect(safeHref('//evil.example/path')).toBeNull();
    expect(safeHref('/\\evil.example')).toBeNull();
    expect(safeMediaUrl('mailto:a@example.org')).toBeNull();
    expect(safeMediaUrl('data:image/png;base64,x')).toBeNull();
    expect(
      videoEmbedUrl('https://evil.example/youtube.com/watch?v=abcdefghijk'),
    ).toBeNull();
    expect(
      videoEmbedUrl('https://www.youtube.com/shorts/abcdefghijk'),
    ).toContain('/embed/abcdefghijk');
    expect(videoEmbedUrl('https://vimeo.com/123456789')).toContain(
      'player.vimeo.com/video/123456789',
    );
    const { container } = render(
      <SimpleBlockContent
        type="VIDEO"
        data={parseSimpleBlockData('VIDEO', { url: 'javascript:alert(1)' })}
      />,
    );
    expect(container.querySelector('video')).toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
  });
});

describe('공개 기사 작성자·태그 연계', () => {
  it('관리 화면 메타의 작성자·카테고리·태그가 공개 화면에 표시된다', async () => {
    const node = await ContentArticleView({
      variant: 'page',
      title: '공지 제목',
      publishedAt: '2026-12-29T09:00:00',
      metadata: {
        page: {
          meta: {
            category: '공지사항',
            author: 'SUNSET 편집팀',
            tags: ['점검', '안내'],
            contentType: 'NOTICE',
          },
          seo: { description: '리드 문단' },
        },
        blocks: [
          { id: 'b1', type: 'RICH_TEXT', data: { html: '<p>본문 내용</p>' } },
        ],
      },
      afterCard: <div>공유·목록 내비</div>,
    });
    const { container } = render(<div>{node}</div>);
    // 게시물 제목은 큰 배너 모양 타이틀 컴포넌트(테마 키 포함)로 표시된다.
    const titleBanner = container.querySelector(
      '.sunset-region-article-header',
    );
    expect(titleBanner).not.toBeNull();
    expect(titleBanner?.querySelector('h1')?.textContent).toBe('공지 제목');
    expect(titleBanner?.textContent).toContain('리드 문단');
    // 작성자는 메타 행과 하단 작성자 컴포넌트에 함께 표시된다.
    expect(screen.getAllByText('SUNSET 편집팀').length).toBeGreaterThanOrEqual(
      2,
    );
    expect(screen.getByText('공지사항')).toBeInTheDocument();
    expect(screen.getByText('#점검')).toBeInTheDocument();
    expect(screen.getByText('#안내')).toBeInTheDocument();
    expect(screen.getByText('본문 내용')).toBeInTheDocument();
    // 작성자 컴포넌트는 태그 바로 밑, 공유·목록 내비보다 위에 온다.
    const tag = screen.getByText('#점검');
    const authorCard = screen.getByLabelText('작성자');
    const footerNav = screen.getByText('공유·목록 내비');
    expect(
      tag.compareDocumentPosition(authorCard) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      authorCard.compareDocumentPosition(footerNav) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('본문 폭은 템플릿·레이아웃 값과 무관하게 기본 960px 토큰으로 같다', async () => {
    for (const meta of [
      { contentType: 'PAGE' },
      { contentType: 'GUIDE', layout: 'narrow' },
      { contentType: 'NOTICE', layout: 'full' },
    ]) {
      const node = await ContentArticleView({
        variant: 'page',
        title: '폭 확인',
        publishedAt: '2026-12-29T09:00:00',
        metadata: {
          page: { meta },
          blocks: [
            { id: 'b1', type: 'RICH_TEXT', data: { html: '<p>본문</p>' } },
          ],
        },
      });
      const { container, unmount } = render(<div>{node}</div>);
      const articleClass = container.querySelector('article')?.className ?? '';
      // 테마 미적용 시 토큰 기본값 960px로 기존 폭과 같고, 영역·화면 키가 붙는다.
      expect(articleClass).toContain(
        'max-w-[var(--sunset-article-width,960px)]',
      );
      expect(articleClass).toContain('sunset-region-article');
      expect(articleClass).toContain('sunset-screen-article');
      // 블록 루트 키(클래스 + data 속성)
      const blockRoot = container.querySelector('[data-sunset-block]');
      expect(blockRoot?.getAttribute('data-sunset-block')).toBe('RICH_TEXT');
      expect(blockRoot?.className).toContain('sunset-block-rich-text');
      unmount();
    }
  });
});
