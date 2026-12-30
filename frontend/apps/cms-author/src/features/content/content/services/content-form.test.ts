import { describe, expect, it } from 'vitest';

import type { ContentFormValues } from '@/features/content/types/types/content';

import {
  buildMetadataFromForm,
  flattenMetadataForForm,
  getDefaultMetadataFormValues,
} from './content-form';

function formValues(
  overrides: Partial<ContentFormValues> = {},
): ContentFormValues {
  return {
    title: '제목',
    slug: 'sample',
    ...getDefaultMetadataFormValues(),
    ...overrides,
  };
}

function pageOf(metadata: Record<string, unknown>): Record<string, any> {
  return metadata.page as Record<string, any>;
}

const SEED_LIKE_METADATA = {
  schemaVersion: 1,
  page: {
    meta: { author: 'sunset', slug: 'intro', language: 'ko-KR' },
    geo: { authorName: 'sunset', aiSummary: '요약' },
    source: { name: 'sunset', url: 'https://example.org/repo' },
  },
  blocks: [],
};

describe('작성자 프로필 선택(pageAuthorName)', () => {
  it('기존 metadata의 작성자를 폼으로 읽는다', () => {
    expect(flattenMetadataForForm(SEED_LIKE_METADATA).pageAuthorName).toBe(
      'sunset',
    );
  });

  it('meta.author가 없으면 geo.authorName, source.name 순으로 읽는다', () => {
    const geoOnly = {
      page: {
        meta: {},
        geo: { authorName: '지오저자' },
        source: { name: '출처저자' },
      },
    };
    expect(flattenMetadataForForm(geoOnly).pageAuthorName).toBe('지오저자');
    const sourceOnly = {
      page: { meta: {}, geo: {}, source: { name: '출처저자' } },
    };
    expect(flattenMetadataForForm(sourceOnly).pageAuthorName).toBe('출처저자');
  });

  it('선택한 작성자가 meta.author·geo.authorName·source.name에 함께 저장되고 source.url은 보존된다', () => {
    const built = buildMetadataFromForm(
      formValues({ pageAuthorName: '홍길동' }),
      [],
      SEED_LIKE_METADATA,
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const page = pageOf(built.metadata);
    expect(page.meta.author).toBe('홍길동');
    expect(page.geo.authorName).toBe('홍길동');
    expect(page.source).toEqual({
      name: '홍길동',
      url: 'https://example.org/repo',
    });
  });

  it('작성자를 바꾸지 않고 저장해도 기존 작성자가 사라지지 않는다', () => {
    const flat = flattenMetadataForForm(SEED_LIKE_METADATA);
    const built = buildMetadataFromForm(
      formValues(flat),
      [],
      SEED_LIKE_METADATA,
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const page = pageOf(built.metadata);
    expect(page.meta.author).toBe('sunset');
    expect(page.geo.authorName).toBe('sunset');
    expect(page.source.name).toBe('sunset');
  });

  it('선택을 해제하면 세 필드가 함께 비워진다', () => {
    const built = buildMetadataFromForm(
      formValues({ pageAuthorName: '' }),
      [],
      SEED_LIKE_METADATA,
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const page = pageOf(built.metadata);
    expect(page.meta.author).toBe('');
    expect(page.geo.authorName).toBe('');
    expect(page.source.name).toBe('');
    expect(page.source.url).toBe('https://example.org/repo');
  });

  it('신규 콘텐츠에서도 작성자 필드 뼈대가 만들어진다', () => {
    const built = buildMetadataFromForm(
      formValues({ pageAuthorName: 'sunset' }),
      [],
      null,
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const page = pageOf(built.metadata);
    expect(page.meta.author).toBe('sunset');
    expect(page.geo.authorName).toBe('sunset');
    expect(page.source.name).toBe('sunset');
  });
});

describe('작성자 ID·게시물 폭·태그 정규화', () => {
  it('작성자 ID와 프로필 스냅샷, 폭, 중복 없는 태그 최대 6개를 저장하고 다시 읽는다', () => {
    const built = buildMetadataFromForm(
      formValues({
        pageAuthorName: '홍길동',
        pageAuthorId: '7',
        pageAuthorOrganization: 'SUNSET',
        pageAuthorPositionName: '편집자',
        pageMetaLayout: 'wide',
        pageMetaContentType: 'faq',
        pageMetaTags: 'CMS, cms, SEO, a, b, c, d, e',
      }),
      [],
      null,
    );
    expect(built.ok).toBe(true);
    if (!built.ok) return;
    const page = pageOf(built.metadata);
    expect(page.meta.authorId).toBe(7);
    expect(page.meta.authorProfile.organization).toBe('SUNSET');
    expect(page.meta.layout).toBe('wide');
    expect(page.meta.contentType).toBe('FAQ');
    expect(page.meta.tags).toEqual(['CMS', 'SEO', 'a', 'b', 'c', 'd']);
    const flat = flattenMetadataForForm(built.metadata);
    expect(flat.pageAuthorId).toBe('7');
    expect(flat.pageAuthorOrganization).toBe('SUNSET');
    expect(flat.pageMetaLayout).toBe('wide');
  });
});
