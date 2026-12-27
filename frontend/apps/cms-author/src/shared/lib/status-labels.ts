/**
 * 서버 상태·유형 코드 → 한국어 라벨 매핑.
 *
 * 목록 화면에는 코드 원문(GENERAL/PUBLISHED/ACTIVE/ROLE_ADMIN 등)을 그대로 노출하지 않고
 * 이 유틸의 라벨을 표시한다. 원본 코드는 `title` 속성에만 남긴다.
 * 매핑에 없는 코드는 '기타'로 표시해 영문 코드가 화면에 새지 않게 한다.
 */
const CODE_LABELS: Readonly<Record<string, string>> = {
  // 공통·구분
  GENERAL: '일반',
  SYSTEM: '시스템',
  CONTENT_TYPE: '콘텐츠 유형',
  ALL: '전체',
  NONE: '없음',
  SELF: '현재 창',
  BLANK: '새 창',
  TRUE: '사용',
  FALSE: '미사용',
  // 발행·콘텐츠 상태
  PUBLISHED: '발행',
  UNPUBLISHED: '미발행',
  ARCHIVED: '보관',
  DRAFT: '초안',
  EDITING_IN_PROGRESS: '수정 중',
  APPLIED: '반영 완료',
  SCHEDULED: '예약',
  // 계정·활성 상태
  ACTIVE: '활성',
  INACTIVE: '비활성',
  DORMANT: '휴면',
  SUSPENDED: '정지',
  WITHDRAWN: '탈퇴',
  LOCKED: '잠금',
  ENABLED: '사용',
  DISABLED: '미사용',
  // 결재·처리 상태
  PENDING: '대기',
  SUBMITTED: '접수',
  IN_REVIEW: '결재 중',
  APPROVED: '승인',
  REJECTED: '반려',
  CANCELLED: '취소',
  CANCELED: '취소',
  PROCESSING: '처리 중',
  PROCESSED: '처리 완료',
  COMPLETED: '완료',
  DONE: '완료',
  FAILED: '실패',
  SUCCESS: '성공',
  READY: '준비 완료',
  WAITING: '대기',
  // 우선순위·요청 유형
  NORMAL: '일반',
  URGENT: '긴급',
  DEPLOY: '즉시 발행',
  SCHEDULE_DEPLOY: '예약 발행',
  CANCEL: '발행 취소',
  SCHEDULE_CANCEL: '예약 취소',
  // 역할
  ROLE_SUPER_ADMIN: '최고 관리자',
  ROLE_ADMIN: '관리자',
  ROLE_EDITOR: '편집자',
  ROLE_REVIEWER: '검토자',
  ROLE_AUTHOR: '작성자',
  ROLE_VIEWER: '열람자',
  SUPER_ADMIN: '최고 관리자',
  ADMIN: '관리자',
  EDITOR: '편집자',
  REVIEWER: '검토자',
  AUTHOR: '작성자',
  VIEWER: '열람자',
  // 작업 유형(로그)
  CREATE: '등록',
  UPDATE: '수정',
  DELETE: '삭제',
  READ: '조회',
  LOGIN: '로그인',
  LOGOUT: '로그아웃',
  EXPORT: '내보내기',
  DOWNLOAD: '다운로드',
  UPLOAD: '업로드',
  APPROVE: '승인',
  REJECT: '반려',
  PUBLISH: '발행',
  UNPUBLISH: '발행 취소',
  // 리소스 유형(로그)
  CONTENT: '콘텐츠',
  ASSET: '자산',
  USER: '사용자',
  MENU: '메뉴',
  ROLE: '역할',
  TEMPLATE: '템플릿',
  BANNER: '배너',
  POPUP: '팝업',
  TAG: '태그',
  POST: '게시물',
  NOTIFICATION: '알림',
  DEPARTMENT: '부서',
  GROUP: '그룹',
  TAXONOMY: '분류',
  SITE_NODE: '사이트 구조',
  // 알림 구분
  SENT: '발신',
  RECEIVED: '수신',
};

function normalizeCode(code: string | null | undefined): string {
  return (code ?? '').trim().toUpperCase();
}

/** 매핑에 있는 코드인지 여부 (이미 한국어인 표시값을 건드리지 않을 때 사용) */
export function hasCodeLabel(code: string | null | undefined): boolean {
  const key = normalizeCode(code);
  return key.length > 0 && Object.prototype.hasOwnProperty.call(CODE_LABELS, key);
}

/**
 * 코드 → 한국어 라벨. 비어 있으면 '—', 매핑에 없으면 fallback(기본 '기타').
 * 원본 코드는 호출부에서 `title` 속성으로만 노출한다.
 */
export function codeLabel(
  code: string | null | undefined,
  fallback = '기타',
): string {
  const key = normalizeCode(code);
  if (key.length === 0) {
    return '—';
  }
  // eslint-disable-next-line security/detect-object-injection -- key is a server enum code
  return CODE_LABELS[key] ?? fallback;
}

/**
 * 이미 한국어 표시값일 수 있는 값용: 알려진 코드일 때만 라벨로 바꾸고,
 * 그 외(한국어 이름 등)는 원문을 유지한다.
 */
export function codeLabelIfKnown(value: string | null | undefined): string | null {
  const raw = (value ?? '').trim();
  if (raw.length === 0) {
    return null;
  }
  return hasCodeLabel(raw) ? codeLabel(raw) : raw;
}

/**
 * 로그 작업 유형처럼 `ContentController#list` 형태이거나 코드인 값을 라벨로 바꾼다.
 * 메서드명에서 동작 동사를 추출해 매핑하고, 알 수 없으면 '기타'.
 */
export function actionTypeLabel(raw: string | null | undefined): string {
  const value = (raw ?? '').trim();
  if (value.length === 0) {
    return '—';
  }
  if (hasCodeLabel(value)) {
    return codeLabel(value);
  }
  const method = value.includes('#') ? value.split('#').pop() ?? '' : value;
  const verb = method
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toUpperCase()
    .split('_')[0];
  const verbLabels: Readonly<Record<string, string>> = {
    LIST: '목록 조회',
    GET: '조회',
    DETAIL: '상세 조회',
    CREATE: '등록',
    UPDATE: '수정',
    PATCH: '수정',
    DELETE: '삭제',
    REMOVE: '삭제',
    LOGIN: '로그인',
    LOGOUT: '로그아웃',
    APPROVE: '승인',
    REJECT: '반려',
    EXPORT: '내보내기',
    DOWNLOAD: '다운로드',
    UPLOAD: '업로드',
    SUBMIT: '상신',
    CANCEL: '취소',
    SEARCH: '검색',
  };
  // eslint-disable-next-line security/detect-object-injection -- verb derived from server action code
  return verbLabels[verb] ?? '기타';
}
