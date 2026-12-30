package com.sunset.cms.author.content.content.service.support;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.ContentSlug;

/**
 * ContentSupport — 공유 상수와 무상태 헬퍼.
 */
public final class ContentSupport {

    private ContentSupport() {
    }

    public static final String SERVICE_PUBLISHED = "PUBLISHED";

    public static final String SERVICE_ARCHIVED = "ARCHIVED";

    public static final String CONTENT_DEPLOY_SUBJECT_TYPE = "CONTENT";

    public static final String PAYLOAD_KEY_CONTENT_ID = "contentId";

    /** metadata JSON 키(API·클라이언트 camelCase와 동일). */
    public static final String METADATA_KEY_CONTENT_TYPE_ID = "contentTypeId";

    public static final String CONTENT_DEPLOY_EVENT_PUBLISHED = "CONTENT_PUBLISHED";

    /** 검색 색인 upsert(이미 발행된 콘텐츠 본문 수정 등). 생성·미발행 단계에서는 큐에 넣지 않는다. */
    public static final String CONTENT_DEPLOY_EVENT_SEARCH_INDEX_UPSERT = "CONTENT_SEARCH_INDEX_UPSERT";

    public static final String WORKFLOW_DRAFT = "DRAFT";

    public static final String WORKFLOW_EDITING = "EDITING_IN_PROGRESS";

    public static final String WORKFLOW_PENDING = "PENDING_APPROVAL";

    public static final String WORKFLOW_REJECTED = "REJECTED";

    public static final String WORKFLOW_SCHEDULED = "SCHEDULED";

    public static final String WORKFLOW_CANCELLED = "CANCELLED";

    public static final String WORKFLOW_MERGED = "MERGED";

    public static final String WORKFLOW_SUPERSEDED = "SUPERSEDED";

    public static final int MAX_PAGE_SIZE = 250;

    public static void assertSlugPresent(String slug) {
        String s = slug != null ? slug.trim() : null;
        if (s == null || s.isEmpty()) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_REQUIRED);
        }
        String normalized = ContentSlug.normalize(s);
        if (normalized == null || !ContentSlug.isValidFormat(normalized) || ContentSlug.isReservedPath(normalized)) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_INVALID);
        }
    }

    public static void assertWorkflowTransitionAllowed(String from, String to) {
        // 도메인 워크플로 전이 규칙을 코드로 명시해 잘못된 상태 변경을 런타임에서 즉시 차단한다.
        boolean allowed = switch (to) {
            case WORKFLOW_PENDING -> WORKFLOW_DRAFT.equals(from)
                    || WORKFLOW_EDITING.equals(from)
                    || WORKFLOW_REJECTED.equals(from)
                    || WORKFLOW_CANCELLED.equals(from);
            case WORKFLOW_REJECTED, WORKFLOW_CANCELLED -> WORKFLOW_PENDING.equals(from);
            default -> true;
        };
        if (!allowed) {
            throw new BusinessException(
                    ErrorCode.INVALID_CONTENT_STATUS,
                    "허용되지 않은 워크플로 전이입니다: " + from + " -> " + to
            );
        }
    }
}
