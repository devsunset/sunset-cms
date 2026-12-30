package com.sunset.cms.worker.processing.deploy.dto.response;

/**
 * 발행 결재 요청 항목. {@code revisionId}는 신청 시점에 고정된 작업 리비전이며,
 * 레거시 항목은 null이라 실행 시점 활성 리비전으로 폴백한다.
 */
public record DeployRequestItemInternalResponse(
        Long contentId,
        Long revisionId
) {
}
