import { describe, expect, it } from 'vitest';

import { imageBlockDefinition } from './index';

describe('imageBlockDefinition.parseData', () => {
  it('자산 ID와 스토리지 UUID를 유지한다', () => {
    const uuid = 'a'.repeat(32);
    const parsed = imageBlockDefinition.parseData({
      webAssetId: 10,
      mobileAssetId: 20,
      webAlt: '웹 대체텍스트',
      webStorageUuid: uuid,
    });
    expect(parsed.webAssetId).toBe(10);
    expect(parsed.mobileAssetId).toBe(20);
    expect(parsed.webAlt).toBe('웹 대체텍스트');
    expect(parsed.webStorageUuid).toBe(uuid);
  });

  it('문자열 자산 ID를 숫자로 변환하고 소수점은 절삭한다', () => {
    expect(imageBlockDefinition.parseData({ webAssetId: '42' }).webAssetId).toBe(42);
    expect(imageBlockDefinition.parseData({ webAssetId: 7.9 }).webAssetId).toBe(7);
  });

  it('0 이하이거나 숫자가 아닌 자산 ID는 null로 교정한다', () => {
    expect(imageBlockDefinition.parseData({ webAssetId: 0 }).webAssetId).toBeNull();
    expect(imageBlockDefinition.parseData({ webAssetId: -3 }).webAssetId).toBeNull();
    expect(imageBlockDefinition.parseData({ webAssetId: 'abc' }).webAssetId).toBeNull();
  });

  it('32hex가 아닌 스토리지 UUID는 null로 교정한다', () => {
    expect(imageBlockDefinition.parseData({ webStorageUuid: 'not-a-uuid' }).webStorageUuid).toBeNull();
    expect(imageBlockDefinition.parseData({ webStorageUuid: 'A'.repeat(32) }).webStorageUuid).toBe('a'.repeat(32));
  });

  it('레거시 alt/caption을 웹·모바일 필드로 폴백한다', () => {
    const parsed = imageBlockDefinition.parseData({ alt: '공통 alt', caption: '공통 캡션' });
    expect(parsed.webAlt).toBe('공통 alt');
    expect(parsed.mobileAlt).toBe('공통 alt');
    expect(parsed.webCaption).toBe('공통 캡션');
    expect(parsed.mobileCaption).toBe('공통 캡션');
  });

  it('객체가 아닌 입력은 기본값으로 대체한다', () => {
    expect(imageBlockDefinition.parseData(undefined)).toEqual(imageBlockDefinition.defaultData());
  });
});
