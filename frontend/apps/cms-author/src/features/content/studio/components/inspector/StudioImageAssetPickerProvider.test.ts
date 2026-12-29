import { describe, expect, it } from 'vitest';

import { assetPublishUrl } from './StudioImageAssetPickerProvider';

const UUID = '1fe2f2895f8f8523ee4d35ada57a3b1a';

describe('assetPublishUrl', () => {
  it('fileKey에서 공개 자산 경로를 만든다', () => {
    expect(assetPublishUrl(`default/${UUID}/v1/guide.pdf`)).toBe(`/assets/${UUID}/guide.pdf`);
    expect(assetPublishUrl(`default/${UUID}/v1/intro.mp4`)).toBe(`/assets/${UUID}/intro.mp4`);
  });

  it('한글 파일명은 인코딩한다', () => {
    expect(assetPublishUrl(`default/${UUID}/v1/안내문.pdf`)).toBe(
      `/assets/${UUID}/${encodeURIComponent('안내문.pdf')}`,
    );
  });

  it('storageUuid가 없으면 null을 반환한다', () => {
    expect(assetPublishUrl('default/no-uuid/v1/guide.pdf')).toBeNull();
    expect(assetPublishUrl('')).toBeNull();
  });
});
