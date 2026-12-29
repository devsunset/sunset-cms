package com.sunset.cms.author.content.content.dto.response;

import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.ContentRevisionResponse;

/** 콘텐츠 라이브/활성 리비전 비교 응답. JSON 필드명은 기존 Map 응답과 동일하다. */
public record ContentDiffResponse(
        Long contentId,
        ContentResponse live,
        ContentRevisionResponse activeRevision) {
}
