package com.sunset.cms.common.dto.response;

import java.util.List;

/**
 * SearchResultResponse 레코드.
 *
 * 계층 간 데이터 전달을 위한 구조를 정의한다.
 * 요청/응답/조회 모델의 필드 의미를 고정해 API 계약을 안정적으로 유지한다.
 */
public record SearchResultResponse<T>(
        long total,
        int page,
        int size,
        List<T> items
) {
    /** 팩토리 메서드. 가독성을 위해 사용을 권장합니다. */
    public static <T> SearchResultResponse<T> of(long total, int page, int size, List<T> items) {
        return new SearchResultResponse<>(total, page, size, items);
    }
}
