package com.sunset.cms.author.logs.export.model;

/**
 * ExportType 열거형.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public enum ExportType {
    AUDIT_LOG,
    USER_ADMIN,
    /** 인박스 알림 목록. */
    INBOX,
    /** 알림 템플릿 목록. */
    NOTIFICATION_TEMPLATE,
    /** 다운로드 이력(사유) 목록 자체를 내보낼 때 이력 구분용. */
    DOWNLOAD_EXPORT_LOG,
    /** 계정 신청 목록. */
    ACCOUNT_REQUEST
}
