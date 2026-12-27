import { templateBlocksToStudioBlocks } from '@/features/content/types/lib/map-template-blocks';
import { applyPreviewPlaceholdersToStudioBlocks } from '@/features/content/types/lib/preview-placeholders';
import type { ContentTypesDetail } from '@/features/content/types/types';

import { type AnyContentBlock, type StudioBlock,studioBlocksToContentBlocksForPreview } from '@sunset/cms-blocks';

/** 플레이스홀더 적용까지 끝난 스튜디오 블록(미리보기·아웃라인 공통). */
export function buildStudioBlocksForTemplatePreview(detail: ContentTypesDetail): StudioBlock[] {
  const studio = templateBlocksToStudioBlocks(detail.blocks);
  return applyPreviewPlaceholdersToStudioBlocks(studio);
}

/**
 * 콘텐츠 유형 상세 → 퍼블리셔 미리보기용 블록.
 * 템플릿에 채운 값은 유지하고, 비어 있는 필드만 미리보기용 플레이스홀더로 채운다(저장 데이터와 분리).
 */
export function buildContentBlocksForTemplatePreview(detail: ContentTypesDetail): AnyContentBlock[] {
  return studioBlocksToContentBlocksForPreview(buildStudioBlocksForTemplatePreview(detail));
}
