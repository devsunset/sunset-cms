/**
 * CSS 테마 관리 타입.
 *
 * 백엔드 API 계약(BFF 경유 `/api/admin/site/css-themes` 계열):
 * - GET    /api/admin/site/css-themes                     목록(본문 제외)
 * - POST   /api/admin/site/css-themes                     등록 { name, description, cssBody, source }
 * - GET    /api/admin/site/css-themes/{id}                단건(본문 포함, source 포함)
 * - PUT    /api/admin/site/css-themes/{id}                수정 { name, description, cssBody, source, expectedVersion }
 * - GET    /api/admin/site/css-themes/menu-targets        메뉴 범위 대상 목록(테마 권한 전용)
 * - GET    /api/admin/site/css-themes/content-target?slug= 게시물 범위 대상 조회(테마 권한 전용)
 * - DELETE /api/admin/site/css-themes/{id}                삭제(적용 중이면 거부)
 * - GET    /api/admin/site/css-themes/assignments         할당 목록
 * - PUT    /api/admin/site/css-themes/assignments         할당 { scope, targetId, themeId }
 * - DELETE /api/admin/site/css-themes/assignments?scope=&targetId=  할당 해제
 * - GET    /api/admin/site/css-themes/preview?menuId=&contentId=&home=  적용 해석
 * - GET    /api/admin/site/css-themes/{id}/versions       버전 이력
 * - POST   /api/admin/site/css-themes/{id}/versions/{version}/rollback  롤백 { expectedVersion }
 *
 * 수정·롤백은 편집을 열 때 보관한 version을 expectedVersion으로 보내고,
 * 그 사이 다른 사용자가 바꿨으면 백엔드가 409로 거부한다.
 *
 * 백엔드 scope는 SITE/HOME/MENU/CONTENT이며 화면은 ALL/MAIN/MENU/POST로
 * 표시한다(서비스 계층에서 변환). 테마 CSS는 `--sunset-*` 토큰과
 * `sunset-block-*`/`sunset-region-*`/`sunset-screen-*` 선택자를 쓴다.
 * 키 목록의 단일 기준은 @sunset/cms-theme/css-theme-keys다.
 */

/** 적용 범위(화면 표시용). MENU/POST는 대상 id가 함께 필요하다. */
export type CssThemeScope = 'ALL' | 'MAIN' | 'MENU' | 'POST';

export type CssThemeSource = 'SAMPLE' | 'UPLOAD' | 'MANUAL';

/** 테마가 현재 적용된 범위 한 건. */
export type CssThemeApplication = Readonly<{
  scope: CssThemeScope;
  /** MENU: 사이트 노드 id, POST: 게시물 id. ALL/MAIN은 null. */
  targetId?: number | null;
  /** 화면 표시용 대상 키(메뉴 경로·게시물 slug 등). */
  targetKey?: string | null;
  /** 화면 표시용 대상 이름(메뉴 이름·게시물 제목). */
  targetLabel?: string | null;
  appliedAt?: string | null;
  appliedBy?: string | null;
}>;

export type CssThemeItem = Readonly<{
  id: number;
  name: string;
  description?: string | null;
  cssText: string;
  source: CssThemeSource;
  /** 현재 버전 번호(1부터). */
  versionNo: number;
  /** 저장된 본문의 해시(64hex). 실제 사이트 미리보기 강제 적용에 쓴다. */
  contentHash?: string | null;
  applications: readonly CssThemeApplication[];
  createdAt?: string | null;
  updatedAt?: string | null;
  createdBy?: string | null;
  updatedBy?: string | null;
}>;

export type CssThemeWriteRequest = Readonly<{
  name: string;
  description?: string | null;
  cssText: string;
  source: CssThemeSource;
  /** 수정 시 편집을 열 때의 버전(동시성 검사). 등록 시에는 보내지 않는다. */
  expectedVersion?: number | null;
}>;

/** 메뉴 범위 적용 대상 한 건(menu-targets 전용 엔드포인트). */
export type CssThemeMenuTarget = Readonly<{
  id: number;
  name: string;
  path: string;
  label: string;
}>;

/** 실제 사이트 미리보기 빠른 이동용 게시물 예시 한 건. */
export type CssThemePreviewPost = Readonly<{
  title: string;
  slug: string;
  /** 공개 사이트 내부 경로(메뉴 경로 + slug). */
  path: string;
}>;

/** 게시물 범위 적용 대상(content-target 전용 엔드포인트). */
export type CssThemeContentTarget = Readonly<{
  id: number;
  title: string;
  slug: string;
}>;

export type CssThemeApplyRequest = Readonly<{
  scope: CssThemeScope;
  /** MENU: 사이트 노드 id 문자열, POST: 게시물 slug. ALL/MAIN은 null. */
  targetKey?: string | null;
  /** 이미 알고 있는 대상 id(해제 시 사용). */
  targetId?: number | null;
}>;

export type CssThemeVersionItem = Readonly<{
  versionNo: number;
  cssText: string;
  note?: string | null;
  createdAt?: string | null;
  createdBy?: string | null;
  /** 현재 적용 중인 버전인지. */
  current?: boolean;
}>;

/** 허용 CSS 변수 키 한 건(키 목록 복사·알 수 없는 키 경고 기준). */
export type CssThemeKeyDef = Readonly<{
  /** `--sunset-background` 형태. */
  key: string;
  label: string;
  group: string;
  /** 기본값(HSL 삼중값 또는 길이·폰트). */
  defaultValue: string;
  description: string;
}>;

export const CSS_THEME_SCOPE_LABEL: Readonly<Record<CssThemeScope, string>> = {
  ALL: '전체',
  MAIN: '메인',
  MENU: '메뉴',
  POST: '게시물',
};

export const CSS_THEME_SOURCE_LABEL: Readonly<Record<CssThemeSource, string>> =
  {
    SAMPLE: '샘플',
    UPLOAD: '업로드',
    MANUAL: '직접 편집',
  };
