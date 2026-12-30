import { afterEach, describe, expect, it, vi } from 'vitest';

import { parseSimpleBlockData } from '../blocks/simple/definitions';
import { SimpleBlockContent } from '../blocks/simple/View';
import { resolveStoredAssetUrl } from './publish-asset-urls';

import { render } from '@testing-library/react';

const UUID = 'a'.repeat(32);

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('저장된 공개 자산 경로 변환', () => {
  it('Author 셸에서는 /assets/ 경로를 세션 프록시 경로로 바꾼다', () => {
    vi.stubEnv('NEXT_PUBLIC_CMS_SHELL', 'author');
    vi.stubEnv('NEXT_PUBLIC_PUBLISH_API_URL', '');
    expect(resolveStoredAssetUrl(`/assets/${UUID}/photo.png`)).toBe(
      `/asset/admin/${UUID}/photo.png`,
    );
  });

  it('Publish 셸에서는 /assets/ 경로를 그대로 둔다', () => {
    vi.stubEnv('NEXT_PUBLIC_CMS_SHELL', 'publish');
    vi.stubEnv('NEXT_PUBLIC_PUBLISH_API_URL', '');
    expect(resolveStoredAssetUrl(`/assets/${UUID}/photo.png`)).toBe(
      `/assets/${UUID}/photo.png`,
    );
  });

  it('외부 주소와 일반 경로는 손대지 않는다', () => {
    vi.stubEnv('NEXT_PUBLIC_CMS_SHELL', 'author');
    expect(resolveStoredAssetUrl('https://example.com/a.png')).toBe(
      'https://example.com/a.png',
    );
    expect(resolveStoredAssetUrl('/files/a.pdf')).toBe('/files/a.pdf');
    expect(resolveStoredAssetUrl('/assets/not-a-uuid/a.png')).toBe(
      '/assets/not-a-uuid/a.png',
    );
  });

  it('Author 미리보기에서 갤러리·동영상·파일 다운로드가 프록시 경로로 렌더링된다', () => {
    vi.stubEnv('NEXT_PUBLIC_CMS_SHELL', 'author');
    vi.stubEnv('NEXT_PUBLIC_PUBLISH_API_URL', '');

    const gallery = render(
      <SimpleBlockContent
        type="GALLERY"
        data={parseSimpleBlockData('GALLERY', {
          title: '사진',
          items: `/assets/${UUID}/photo.png | 첫 사진`,
        })}
      />,
    );
    expect(gallery.container.querySelector('img')?.getAttribute('src')).toBe(
      `/asset/admin/${UUID}/photo.png`,
    );

    const video = render(
      <SimpleBlockContent
        type="VIDEO"
        data={parseSimpleBlockData('VIDEO', {
          title: '소개 영상',
          url: `/assets/${UUID}/intro.mp4`,
          caption: '',
        })}
      />,
    );
    expect(video.container.querySelector('video')?.getAttribute('src')).toBe(
      `/asset/admin/${UUID}/intro.mp4`,
    );

    const file = render(
      <SimpleBlockContent
        type="FILE_DOWNLOAD"
        data={parseSimpleBlockData('FILE_DOWNLOAD', {
          label: '안내문.pdf',
          href: `/assets/${UUID}/guide.pdf`,
          description: '',
        })}
      />,
    );
    expect(file.container.querySelector('a')?.getAttribute('href')).toBe(
      `/asset/admin/${UUID}/guide.pdf`,
    );
  });
});
