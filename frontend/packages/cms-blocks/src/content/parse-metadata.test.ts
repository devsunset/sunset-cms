import { describe, expect, it } from 'vitest';

import { parseBlocksFromMetadata } from './parse-metadata';

describe('parseBlocksFromMetadata', () => {
  it('등록된 블록을 파싱한다', () => {
    const blocks = parseBlocksFromMetadata({
      blocks: [{ id: 'b1', type: 'HEADING', data: { level: 2, text: '제목' } }],
    });
    expect(blocks).toHaveLength(1);
    expect(blocks?.[0]).toMatchObject({ id: 'b1', type: 'HEADING', data: { level: 2, text: '제목' } });
  });

  it('등록되지 않은 블록 타입은 버린다', () => {
    const blocks = parseBlocksFromMetadata({
      blocks: [
        { id: 'b1', type: 'AI_SUMMARY', data: { title: '요약', items: [] } },
        { id: 'b2', type: 'HEADING', data: { level: 3, text: '남는 제목' } },
      ],
    });
    expect(blocks).toHaveLength(1);
    expect(blocks?.[0]?.type).toBe('HEADING');
  });

  it('metadata가 객체가 아니거나 blocks가 배열이 아니면 null을 반환한다', () => {
    expect(parseBlocksFromMetadata(null)).toBeNull();
    expect(parseBlocksFromMetadata('문자열')).toBeNull();
    expect(parseBlocksFromMetadata({})).toBeNull();
    expect(parseBlocksFromMetadata({ blocks: '아님' })).toBeNull();
  });

  it('유효한 블록이 하나도 없으면 null을 반환한다', () => {
    expect(parseBlocksFromMetadata({ blocks: [] })).toBeNull();
    expect(parseBlocksFromMetadata({ blocks: [{ type: 'HEADING' }] })).toBeNull();
    expect(parseBlocksFromMetadata({ blocks: ['문자열', 42, null] })).toBeNull();
  });

  it('id가 없으면 새 id를 부여한다', () => {
    const blocks = parseBlocksFromMetadata({
      blocks: [{ type: 'HEADING', data: { level: 2, text: '제목' } }],
    });
    expect(blocks?.[0]?.id).toBeTruthy();
  });
});
