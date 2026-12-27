/** 신규 콘텐츠 작성 화면: 유형 선택 시 스튜디오 undo 스택을 분리하기 위한 키. */
export function newContentStudioHistoryKey(contentTypeId: number | null): string {
  if (contentTypeId === null) {
    return 'new-content';
  }
  return `new-content-ct-${contentTypeId}`;
}
