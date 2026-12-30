package com.sunset.cms.author.content.deploy.dto.request;

/**
 * DeployQueueListPagingInternalRequest 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record DeployQueueListPagingInternalRequest(String sortBy, boolean sortDesc, int offset, int limit) {

    /** offset/limit만 교체한 사본을 만든다. */
    public DeployQueueListPagingInternalRequest withPaging(int newOffset, int newLimit) {
        return new DeployQueueListPagingInternalRequest(sortBy, sortDesc, newOffset, newLimit);
    }
}
