/**
 * 자산 목록 화면 UI 카피라이팅(문구만). 코드에서 import 하는 곳:
 * - `AssetsPage`, `AssetFacetFilterPanel`, `AssetListDisplayOptions`
 * 관리자 공통 톤은 admin-page-heading·assets 레이아웃 탭과 맞출 것.
 */
export const ASSETS_LIST_COPYWRITING = {
  toolbar: {
    newAsset: '등록',
  },
  viewSort: {
    viewLabel: '보기',
    grid: '그리드',
    list: '리스트',
    sortLabel: '정렬',
  },
  displayOptions: {
    /** 트리거에 표시: 현재 보기·정렬 요약 */
    panelTitle: '표시 옵션',
    panelHint: '목록 형태와 정렬만 바꿉니다. 저장소·날짜는 왼쪽 저장소 패널에서 고릅니다.',
    viewSection: '보기',
    sortSection: '정렬',
    sortByLabel: '기준',
    sortDirLabel: '방향',
  },
  pathBar: {
    label: '위치',
    ariaPath: '저장소 위치',
  },
  pageInfo: {
    loading: '불러오는 중…',
    pageCount: (n: number) => `이 화면 ${n}건`,
    total: (n: number) => `전체 ${n}건`,
    pagination: (page: number, pageSize: number) => `${page}쪽 · ${pageSize}건씩`,
  },
  selectionRail: {
    hint: '카드를 클릭해 선택하거나 드래그로 영역을 지정하세요. Ctrl+클릭으로 여러 개를 고를 수 있습니다. 세부 정보는 선택 후 상단 액션에서 여세요.',
  },
  empty: {
    noMatchesTitle: '이 조건에 맞는 자산이 없어요',
    noMatchesSubtitle: '필터나 검색을 완화해 보거나, 저장소 범위를 넓혀 보세요.',
    libraryEmptyTitle: '아직 표시할 자산이 없어요',
    libraryEmptySubtitle: '파일을 추가하면 여기에 모입니다.',
    firstAssetCta: '첫 자산 추가',
  },
  filterReset: {
    quickOnly: '빠른 필터만 초기화',
    fullReset: '저장소·필터·검색 초기화',
  },
  facetFilter: {
    triggerLabel: '조건 필터',
    panelTitle: 'Facet 필터',
    panelHint:
      '상태·유형·MIME·업로드 기간입니다. 저장소 트리 날짜와 중복이 아니라 함께 좁힙니다.',
    clearLabel: '초기화',
    closeSheet: '필터 패널 닫기',
  },
  /** 자산 조회 `SystemFilterPanel` 본문 — 검색어·검색 필터(Facet) 제목 */
  searchPanel: {
    qHeading: '검색어',
    facetHeading: '검색 필터',
    facetHint: '',
  },
  search: {
    placeholder: '제목, 설명, 파일명, 태그',
    scopeAllGroupsWithDate: '',
    scopeAllGroups: '',
    scopeGroup: (_groupLabel: string) => '',
    scopeDefault: '',
  },
  railStorage: {
    intro: '',
  },
} as const;
