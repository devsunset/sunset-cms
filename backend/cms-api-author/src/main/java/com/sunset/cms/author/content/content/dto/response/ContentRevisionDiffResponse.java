package com.sunset.cms.author.content.content.dto.response;

import com.sunset.cms.common.dto.response.ContentRevisionResponse;

/**
 * 두 리비전 스냅샷 비교 응답. 화면이 필드별 차이를 계산할 수 있도록 양쪽 스냅샷을 함께 반환한다.
 */
public record ContentRevisionDiffResponse(
        Long contentId,
        ContentRevisionResponse fromRevision,
        ContentRevisionResponse toRevision) {
}
