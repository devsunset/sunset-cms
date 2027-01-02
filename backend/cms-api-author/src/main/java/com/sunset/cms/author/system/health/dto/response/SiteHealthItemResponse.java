package com.sunset.cms.author.system.health.dto.response;

/**
 * 상태 점검 항목 결과. status는 UP(정상)·DEGRADED(일부 이상)·DOWN(장애)·
 * DISABLED(선택 구성 꺼짐)이며, 이상 항목은 원인과 조치 안내를 함께 준다.
 */
public record SiteHealthItemResponse(
        String key,
        String label,
        String status,
        String detail,
        String cause,
        String action,
        long latencyMs) {
}
