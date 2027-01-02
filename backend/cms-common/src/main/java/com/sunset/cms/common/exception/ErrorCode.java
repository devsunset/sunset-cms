package com.sunset.cms.common.exception;

import org.springframework.http.HttpStatus;

/**
 * ErrorCode 열거형.
 *
 * 오류 코드와 예외 전파 규약을 정의하는 예외 처리 구성 요소이다.
 * 클라이언트 응답 형식과 서버 내부 원인(cause) 보존 정책을 함께 관리한다.
 */
public enum ErrorCode {

    // Common
    INTERNAL_ERROR(HttpStatus.INTERNAL_SERVER_ERROR, "COM-001", "내부 서버 오류가 발생했습니다."),
    INVALID_INPUT(HttpStatus.BAD_REQUEST, "COM-002", "잘못된 입력값입니다."),
    RESOURCE_NOT_FOUND(HttpStatus.NOT_FOUND, "COM-003", "요청한 리소스를 찾을 수 없습니다."),
    /** 공개 쓰기 엔드포인트 rate limit 초과(429). Retry-After 헤더와 함께 반환한다. */
    TOO_MANY_REQUESTS(HttpStatus.TOO_MANY_REQUESTS, "COM-004", "요청이 너무 많습니다. 잠시 후 다시 시도하세요."),
    /** 동시 수정·적용 중 삭제처럼 현재 상태와 충돌해 처리할 수 없을 때(409). 새로고침 후 다시 시도한다. */
    RESOURCE_CONFLICT(HttpStatus.CONFLICT, "COM-005", "다른 변경과 충돌했습니다. 최신 내용을 확인한 뒤 다시 시도하세요."),

    // Auth
    UNAUTHORIZED(HttpStatus.UNAUTHORIZED, "AUTH-001", "인증이 필요합니다."),
    INVALID_CREDENTIALS(HttpStatus.UNAUTHORIZED, "AUTH-002", "잘못된 인증 정보입니다."),
    TOKEN_EXPIRED(HttpStatus.UNAUTHORIZED, "AUTH-003", "토큰이 만료되었습니다."),
    ACCESS_DENIED(HttpStatus.FORBIDDEN, "AUTH-004", "접근 권한이 없습니다."),
    TOO_MANY_LOGIN_ATTEMPTS(HttpStatus.TOO_MANY_REQUESTS, "AUTH-005", "로그인 시도 횟수를 초과했습니다. 잠시 후 다시 시도하세요."),
    ACCOUNT_LOCKED(HttpStatus.UNAUTHORIZED, "AUTH-006", "비밀번호 오류 횟수 초과로 계정이 잠겼습니다. 관리자에게 문의하세요."),
    /** 비밀번호 변경 강제 시 일반 API 차단(필터·문서용; HTTP 응답은 403) */
    PASSWORD_CHANGE_REQUIRED(HttpStatus.FORBIDDEN, "AUTH-007", "비밀번호를 변경한 후 이용할 수 있습니다."),
    /** 직무 분리: 요청자 본인은 자기 요청을 승인할 수 없다(cms.approval.prevent-self-approval). */
    SELF_APPROVAL_NOT_ALLOWED(HttpStatus.FORBIDDEN, "AUTH-008", "요청자 본인은 승인할 수 없습니다. 다른 승인자에게 요청하세요."),

    // Content
    CONTENT_NOT_FOUND(HttpStatus.NOT_FOUND, "CONTENT-001", "콘텐츠를 찾을 수 없습니다."),
    CONTENT_ALREADY_PUBLISHED(HttpStatus.CONFLICT, "CONTENT-002", "이미 발행된 콘텐츠입니다."),
    INVALID_CONTENT_STATUS(HttpStatus.BAD_REQUEST, "CONTENT-003", "유효하지 않은 콘텐츠 상태입니다."),
    CONTENT_SLUG_INVALID(HttpStatus.BAD_REQUEST, "CONTENT-004", "유효하지 않은 URL 슬러그입니다."),
    CONTENT_SLUG_DUPLICATE(HttpStatus.CONFLICT, "CONTENT-005", "이미 사용 중인 슬러그입니다."),
    CONTENT_SLUG_REQUIRED(HttpStatus.BAD_REQUEST, "CONTENT-006", "발행하려면 URL 슬러그가 필요합니다."),
    CONTENT_REVISION_NOT_FOUND(HttpStatus.NOT_FOUND, "CONTENT-007", "작업 리비전을 찾을 수 없습니다."),
    CONTENT_WORKFLOW_TRANSITION_INVALID(HttpStatus.BAD_REQUEST, "CONTENT-008", "허용되지 않은 상태 전이입니다."),
    CONTENT_APPROVAL_PENDING_NOT_FOUND(HttpStatus.NOT_FOUND, "CONTENT-009", "승인 대기 중인 리비전을 찾을 수 없습니다."),
    CONTENT_TYPE_NOT_FOUND(HttpStatus.NOT_FOUND, "CONTENT-010", "콘텐츠 유형을 찾을 수 없습니다."),
    /** 다른 사용자가 편집 잠금을 보유 중이라 저장·상태 변경을 막을 때(409). */
    CONTENT_LOCKED(HttpStatus.CONFLICT, "CONTENT-011", "다른 사용자가 편집 중입니다. 잠금이 해제된 뒤 다시 시도하세요."),

    // Backup
    BACKUP_FILE_INVALID(HttpStatus.BAD_REQUEST, "BACKUP-001", "백업 파일 형식이 올바르지 않습니다."),

    // Site (브랜딩·사이트 설정 토글·동의/개인정보)
    /** 사이트 설정에서 해당 기능을 꺼 두었을 때(403). 공개 API가 실제로 막힌다. */
    SITE_FEATURE_DISABLED(HttpStatus.FORBIDDEN, "SITE-001", "현재 사용할 수 없는 기능입니다."),
    /** 로고·파비콘 업로드 파일이 형식·크기 검증을 통과하지 못했을 때(400). */
    SITE_BRANDING_FILE_INVALID(HttpStatus.BAD_REQUEST, "SITE-002", "업로드 파일이 올바르지 않습니다."),
    /** 알 수 없는 기능 코드로 토글을 바꾸려 할 때(400). */
    SITE_FEATURE_UNKNOWN(HttpStatus.BAD_REQUEST, "SITE-003", "알 수 없는 기능 코드입니다."),

    // Storage
    STORAGE_UPLOAD_FAILED(HttpStatus.INTERNAL_SERVER_ERROR, "STORAGE-001", "파일 업로드에 실패했습니다."),
    STORAGE_FILE_NOT_FOUND(HttpStatus.NOT_FOUND, "STORAGE-002", "파일을 찾을 수 없습니다."),

    // Search
    SEARCH_FAILED(HttpStatus.INTERNAL_SERVER_ERROR, "SEARCH-001", "검색 중 오류가 발생했습니다."),

    // Export
    EXPORT_ROW_LIMIT_EXCEEDED(HttpStatus.BAD_REQUEST, "EXP-001", "다운로드 가능한 최대 건수를 초과했습니다."),

    // Asset
    ASSET_BULK_EMPTY_IDS(HttpStatus.BAD_REQUEST, "ASSET-001", "처리할 자산 ID가 비어 있습니다."),
    ASSET_BULK_TOO_MANY_IDS(HttpStatus.BAD_REQUEST, "ASSET-002", "한 번에 처리 가능한 자산 ID 수를 초과했습니다."),
    ASSET_BULK_EMPTY_TAGS(HttpStatus.BAD_REQUEST, "ASSET-003", "태그 목록이 비어 있습니다."),
    ASSET_WORKFLOW_TRANSITION_INVALID(HttpStatus.BAD_REQUEST, "ASSET-004", "허용되지 않은 자산 심의 상태 전이입니다."),
    ASSET_PUBLIC_NOT_APPROVED(HttpStatus.FORBIDDEN, "ASSET-005", "심의 승인된 자산만 공개할 수 있습니다."),
    /**
     * WebP 최적화(리사이즈·렌디션) 시 libwebp(cwebp/ffmpeg) 실행 실패 또는 미설치.
     * <p>서버에 cwebp를 PATH에 두거나 {@code cms.assets.rendition.cwebp.binary-path}(또는 OS별 binary-path-*)를 설정한다.</p>
     */
    ASSET_WEBP_ENCODE_FAILED(
            HttpStatus.INTERNAL_SERVER_ERROR,
            "ASSET-006",
            "WebP 인코딩에 실패했습니다. libwebp(cwebp) 설치 또는 binary-path 설정을 확인하세요.");

    private final HttpStatus httpStatus;
    private final String code;
    private final String message;

    ErrorCode(HttpStatus httpStatus, String code, String message) {
        this.httpStatus = httpStatus;
        this.code = code;
        this.message = message;
    }

    public HttpStatus getHttpStatus() {
        return httpStatus;
    }

    public String getCode() {
        return code;
    }

    public String getMessage() {
        return message;
    }
}
