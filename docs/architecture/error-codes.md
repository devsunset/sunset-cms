# 오류 코드 목록

`ErrorCode` 열거형에서 자동 생성한다. 직접 수정하지 말고
`scripts/generate-error-codes.py`를 실행한다. 클라이언트는 HTTP 상태와
오류 코드를 기준으로 분기하고 메시지 문자열에 의존하지 않는다.

| 코드 | 이름 | HTTP | 메시지 |
|---|---|---|---|
| COM-001 | INTERNAL_ERROR | 500 | 내부 서버 오류가 발생했습니다. |
| COM-002 | INVALID_INPUT | 400 | 잘못된 입력값입니다. |
| COM-003 | RESOURCE_NOT_FOUND | 404 | 요청한 리소스를 찾을 수 없습니다. |
| COM-004 | TOO_MANY_REQUESTS | 429 | 요청이 너무 많습니다. 잠시 후 다시 시도하세요. |
| COM-005 | RESOURCE_CONFLICT | 409 | 다른 변경과 충돌했습니다. 최신 내용을 확인한 뒤 다시 시도하세요. |
| AUTH-001 | UNAUTHORIZED | 401 | 인증이 필요합니다. |
| AUTH-002 | INVALID_CREDENTIALS | 401 | 잘못된 인증 정보입니다. |
| AUTH-003 | TOKEN_EXPIRED | 401 | 토큰이 만료되었습니다. |
| AUTH-004 | ACCESS_DENIED | 403 | 접근 권한이 없습니다. |
| AUTH-005 | TOO_MANY_LOGIN_ATTEMPTS | 429 | 로그인 시도 횟수를 초과했습니다. 잠시 후 다시 시도하세요. |
| AUTH-006 | ACCOUNT_LOCKED | 401 | 비밀번호 오류 횟수 초과로 계정이 잠겼습니다. 관리자에게 문의하세요. |
| AUTH-007 | PASSWORD_CHANGE_REQUIRED | 403 | 비밀번호를 변경한 후 이용할 수 있습니다. |
| AUTH-008 | SELF_APPROVAL_NOT_ALLOWED | 403 | 요청자 본인은 승인할 수 없습니다. 다른 승인자에게 요청하세요. |
| CONTENT-001 | CONTENT_NOT_FOUND | 404 | 콘텐츠를 찾을 수 없습니다. |
| CONTENT-002 | CONTENT_ALREADY_PUBLISHED | 409 | 이미 발행된 콘텐츠입니다. |
| CONTENT-003 | INVALID_CONTENT_STATUS | 400 | 유효하지 않은 콘텐츠 상태입니다. |
| CONTENT-004 | CONTENT_SLUG_INVALID | 400 | 유효하지 않은 URL 슬러그입니다. |
| CONTENT-005 | CONTENT_SLUG_DUPLICATE | 409 | 이미 사용 중인 슬러그입니다. |
| CONTENT-006 | CONTENT_SLUG_REQUIRED | 400 | 발행하려면 URL 슬러그가 필요합니다. |
| CONTENT-007 | CONTENT_REVISION_NOT_FOUND | 404 | 작업 리비전을 찾을 수 없습니다. |
| CONTENT-008 | CONTENT_WORKFLOW_TRANSITION_INVALID | 400 | 허용되지 않은 상태 전이입니다. |
| CONTENT-009 | CONTENT_APPROVAL_PENDING_NOT_FOUND | 404 | 승인 대기 중인 리비전을 찾을 수 없습니다. |
| CONTENT-010 | CONTENT_TYPE_NOT_FOUND | 404 | 콘텐츠 유형을 찾을 수 없습니다. |
| CONTENT-011 | CONTENT_LOCKED | 409 | 다른 사용자가 편집 중입니다. 잠금이 해제된 뒤 다시 시도하세요. |
| BACKUP-001 | BACKUP_FILE_INVALID | 400 | 백업 파일 형식이 올바르지 않습니다. |
| SITE-001 | SITE_FEATURE_DISABLED | 403 | 현재 사용할 수 없는 기능입니다. |
| SITE-002 | SITE_BRANDING_FILE_INVALID | 400 | 업로드 파일이 올바르지 않습니다. |
| SITE-003 | SITE_FEATURE_UNKNOWN | 400 | 알 수 없는 기능 코드입니다. |
| STORAGE-001 | STORAGE_UPLOAD_FAILED | 500 | 파일 업로드에 실패했습니다. |
| STORAGE-002 | STORAGE_FILE_NOT_FOUND | 404 | 파일을 찾을 수 없습니다. |
| SEARCH-001 | SEARCH_FAILED | 500 | 검색 중 오류가 발생했습니다. |
| EXP-001 | EXPORT_ROW_LIMIT_EXCEEDED | 400 | 다운로드 가능한 최대 건수를 초과했습니다. |
| ASSET-001 | ASSET_BULK_EMPTY_IDS | 400 | 처리할 자산 ID가 비어 있습니다. |
| ASSET-002 | ASSET_BULK_TOO_MANY_IDS | 400 | 한 번에 처리 가능한 자산 ID 수를 초과했습니다. |
| ASSET-003 | ASSET_BULK_EMPTY_TAGS | 400 | 태그 목록이 비어 있습니다. |
| ASSET-004 | ASSET_WORKFLOW_TRANSITION_INVALID | 400 | 허용되지 않은 자산 심의 상태 전이입니다. |
| ASSET-005 | ASSET_PUBLIC_NOT_APPROVED | 403 | 심의 승인된 자산만 공개할 수 있습니다. |
| ASSET-006 | ASSET_WEBP_ENCODE_FAILED | 500 | WebP 인코딩에 실패했습니다. libwebp(cwebp) 설치 또는 binary-path 설정을 확인하세요. |
