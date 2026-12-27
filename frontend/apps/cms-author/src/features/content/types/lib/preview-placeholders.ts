import type { StudioBlock } from '@sunset/cms-blocks';

/** HTML에서 의미 있는 텍스트가 있는지(공백·빈 태그만이면 false) */
function isEffectivelyEmptyRichText(html: string): boolean {
  const stripped = html
    .replaceAll(/<br\s*\/?>/gi, ' ')
    .replaceAll(/<[^>]+>/g, ' ')
    .replaceAll(/\s+/g, ' ')
    .trim();
  return stripped.length === 0;
}

/**
 * 미리보기 표시 전용: 저장 데이터는 건드리지 않고, 빈 필드만 화면용 문구로 채운 복사본을 만든다.
 * (발행·저장 경로에서는 이 함수를 호출하지 않는다.)
 */
export function applyPreviewPlaceholdersToStudioBlocks(blocks: readonly StudioBlock[]): StudioBlock[] {
  return blocks.map((b) => fillStudioBlockForPreview(b));
}

function fillStudioBlockForPreview(block: StudioBlock): StudioBlock {
  if (block.type === 'HEADING') {
    const data = structuredClone(block.data) as any;
    if (!data.text.trim()) {
      return { ...block, data: { ...data, text: '제목 영역 (미리보기)' } };
    }
    return { ...block, data };
  }
  if (block.type === 'RICH_TEXT') {
    const data = structuredClone(block.data) as any;
    if (!data.html?.trim() || isEffectivelyEmptyRichText(data.html)) {
      return {
        ...block,
        data: {
          ...data,
          html:
            '<p class="text-slate-600">본문이 비어 있을 때 표시되는 예시 문단입니다. 실제 게시 시에는 작성한 내용만 반영됩니다.</p>',
        },
      };
    }
    return { ...block, data };
  }
  if (block.type === 'QUOTE') {
    const data = structuredClone(block.data) as any;
    if (!data.quote.trim()) {
      return { ...block, data: { ...data, quote: '인용문 영역 (미리보기)' } };
    }
    return { ...block, data };
  }
  if (block.type === 'IMAGE') {
    return { ...block, data: structuredClone(block.data) };
  }
  const data: any = block.data as any;
  const left = data.columns.left.map((c: any) => fillStudioBlockForPreview(c));
  const right = data.columns.right.map((c: any) => fillStudioBlockForPreview(c));
  return {
    ...block,
    data: {
      ...data,
      columns: { left, right },
    },
  };
}
