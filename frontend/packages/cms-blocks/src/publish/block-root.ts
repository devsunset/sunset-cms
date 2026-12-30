/**
 * CSS 테마 블록 키 계약: 모든 블록 루트에 `sunset-block-{종류}` 클래스와
 * `data-sunset-block="{TYPE}"` 속성을 붙인다. 종류 이름은 타입을 소문자로
 * 바꾸고 밑줄을 하이픈으로 바꾼 것이다(FILE_DOWNLOAD -> file-download).
 * 키 목록의 단일 기준은 @sunset/cms-theme/css-theme-keys다.
 */
export function sunsetBlockClassName(blockType: string): string {
  return `sunset-block-${blockType.trim().toLowerCase().replaceAll('_', '-')}`;
}
