package com.sunset.cms.author.site.consent.dto.response;

import java.util.List;

/** 동의 기록 페이지 응답. */
public record ConsentRecordPageResponse(
        List<ConsentRecordResponse> items,
        long total,
        int page,
        int size) {
}
