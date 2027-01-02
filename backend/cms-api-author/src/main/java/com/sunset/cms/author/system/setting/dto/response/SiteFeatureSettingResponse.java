package com.sunset.cms.author.system.setting.dto.response;

import java.time.OffsetDateTime;

/** 사이트 설정 토글 한 항목. effect는 끄면 실제로 무엇이 막히는지 설명한다. */
public record SiteFeatureSettingResponse(
        String featureCode,
        String label,
        String description,
        String effect,
        boolean enabled,
        String updatedBy,
        OffsetDateTime updatedAt) {
}
