import type { QualityCheckIssue } from '@/features/site/quality-check/types';

export type QualityIssueGroup = Readonly<{
  contentId: number;
  contentTitle: string;
  publicPath: string | null;
  editPath: string;
  errorCount: number;
  warningCount: number;
  issues: readonly QualityCheckIssue[];
}>;

export type SeverityFilter = 'ALL' | 'ERROR' | 'WARNING';

/** 문제 목록을 콘텐츠 단위로 묶는다. 오류가 많은 콘텐츠가 먼저 온다. */
export function groupIssuesByContent(
  issues: readonly QualityCheckIssue[],
): readonly QualityIssueGroup[] {
  const groups = new Map<number, QualityCheckIssue[]>();
  for (const issue of issues) {
    const existing = groups.get(issue.contentId);
    if (existing) {
      existing.push(issue);
    } else {
      groups.set(issue.contentId, [issue]);
    }
  }
  return [...groups.values()]
    .map((groupIssues) => {
      const first = groupIssues[0];
      return {
        contentId: first.contentId,
        contentTitle: first.contentTitle,
        publicPath: first.publicPath,
        editPath: first.editPath,
        errorCount: groupIssues.filter((issue) => issue.severity === 'ERROR')
          .length,
        warningCount: groupIssues.filter(
          (issue) => issue.severity === 'WARNING',
        ).length,
        issues: groupIssues,
      };
    })
    .sort(
      (a, b) =>
        b.errorCount - a.errorCount ||
        b.warningCount - a.warningCount ||
        a.contentTitle.localeCompare(b.contentTitle, 'ko'),
    );
}

/** 심각도와 검색어(제목·경로·대상·설명)로 문제 목록을 거른다. */
export function filterIssues(
  issues: readonly QualityCheckIssue[],
  severity: SeverityFilter,
  keyword: string,
): readonly QualityCheckIssue[] {
  const normalized = keyword.trim().toLowerCase();
  return issues.filter((issue) => {
    if (severity !== 'ALL' && issue.severity !== severity) {
      return false;
    }
    if (normalized.length === 0) {
      return true;
    }
    const haystack = [
      issue.contentTitle,
      issue.publicPath ?? '',
      issue.target ?? '',
      issue.detail,
      issue.ruleCode,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalized);
  });
}

const BLOCK_TYPE_LABELS: Readonly<Record<string, string>> = {
  HEADING: '제목',
  RICH_TEXT: '본문',
  IMAGE: '이미지',
  GALLERY: '갤러리',
  VIDEO: '동영상',
  TABLE: '표',
  LIST: '목록',
  CTA: '버튼/CTA',
  CARD: '카드',
  ACCORDION: '아코디언',
  TABS: '탭',
  DIVIDER: '구분선',
  CODE: '코드',
  FILE_DOWNLOAD: '파일 다운로드',
  BANNER: '배너',
  QUICK_LINKS: '빠른 메뉴',
  STATS: '지표 카드',
  NOTICE_LIST: '공지 목록',
  TITLE_BANNER: '타이틀 배너',
  QUOTE: '인용',
  LAYOUT_ROW: '레이아웃',
};

export function blockTypeLabel(blockType: string | null): string {
  if (blockType == null) {
    return '콘텐츠 전체';
  }
  // eslint-disable-next-line security/detect-object-injection -- 블록 타입 문자열 조회다.
  return BLOCK_TYPE_LABELS[blockType] ?? blockType;
}

const RULE_LABELS: Readonly<Record<string, string>> = {
  LINK_BROKEN_INTERNAL: '깨진 내부 링크',
  LINK_BROKEN_EXTERNAL: '깨진 외부 링크',
  LINK_EXTERNAL_WARNING: '외부 링크 확인 필요',
  LINK_EXTERNAL_BLOCKED: '외부 링크 검사 제외',
  LINK_ASSET_MISSING: '자산 없음',
  LINK_RELATIVE_PATH: '상대 경로',
  LINK_INVALID_FORMAT: '주소 형식 오류',
  LINK_UNSAFE_SCHEME: '허용되지 않는 주소',
  LINK_MAILTO_INVALID: '메일 주소 형식',
  LINK_TEL_INVALID: '전화번호 형식',
  LINK_INTERNAL_FILE_UNVERIFIED: '내부 파일 확인 필요',
  A11Y_IMAGE_ALT_MISSING: '대체 텍스트 없음',
  A11Y_IMAGE_ALT_FILENAME: '대체 텍스트가 파일 이름',
  A11Y_IMAGE_ALT_TOO_LONG: '대체 텍스트가 김',
  A11Y_IMAGE_ALT_REDUNDANT: '대체 텍스트 중복 표현',
  A11Y_HEADING_EMPTY: '빈 제목',
  A11Y_HEADING_FIRST_LEVEL: '첫 제목 단계',
  A11Y_HEADING_LEVEL_SKIP: '제목 단계 건너뜀',
  A11Y_HEADING_H1_IN_BODY: '본문 h1',
  A11Y_LINK_TEXT_EMPTY: '링크 문구 없음',
  A11Y_LINK_TEXT_VAGUE: '링크 문구 모호',
  A11Y_LINK_TEXT_URL: '링크 문구가 주소',
  A11Y_LINK_TEXT_DUPLICATED: '같은 문구 다른 주소',
  A11Y_COLOR_CONTRAST_LOW: '색 대비 부족',
  A11Y_TABLE_HEADER_MISSING: '표 머리글 없음',
  A11Y_TABLE_HEADER_EMPTY: '표 머리글 빈 셀',
  A11Y_VIDEO_DESCRIPTION_MISSING: '동영상 설명 없음',
  A11Y_ITEM_LABEL_EMPTY: '항목 이름 없음',
};

export function ruleLabel(ruleCode: string): string {
  // eslint-disable-next-line security/detect-object-injection -- 규칙 코드 문자열 조회다.
  return RULE_LABELS[ruleCode] ?? ruleCode;
}
