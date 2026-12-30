import type { BlockRootProps } from '../manifest';

/**
 * CSS 테마 블록 키 계약: 블록의 실제 루트 요소에 `sunset-block-{종류}`
 * 클래스와 `data-sunset-block="{TYPE}"` 속성을 붙인다. 종류 이름은 타입을
 * 소문자로 바꾸고 밑줄을 하이픈으로 바꾼 것이다(FILE_DOWNLOAD ->
 * file-download). 키 목록의 단일 기준은 @sunset/cms-theme/css-theme-keys다.
 *
 * 렌더러는 래퍼 div를 씌우지 않는다. 래퍼에 테마 테두리·패딩이 붙고
 * 안쪽 카드/CTA/표가 또 테두리·패딩을 가지면 이중으로 보이기 때문이다.
 * 대신 렌더러가 rootProps를 뷰에 넘기고, 뷰가 자기 루트 요소에
 * blockRootAttrs()로 합쳐 붙인다.
 */
export function sunsetBlockClassName(blockType: string): string {
  return `sunset-block-${blockType.trim().toLowerCase().replaceAll('_', '-')}`;
}

export function sunsetBlockRootProps(blockType: string): BlockRootProps {
  return {
    className: sunsetBlockClassName(blockType),
    'data-sunset-block': blockType,
  };
}

/** 뷰 루트 요소에 펼칠 속성: 테마 키 클래스 + 뷰 자체 클래스 + data 속성. */
export function blockRootAttrs(
  rootProps: BlockRootProps | undefined,
  className: string,
): Readonly<{ className: string; 'data-sunset-block'?: string }> {
  if (rootProps == null) return { className };
  return {
    className: `${rootProps.className} ${className}`.trim(),
    'data-sunset-block': rootProps['data-sunset-block'],
  };
}
