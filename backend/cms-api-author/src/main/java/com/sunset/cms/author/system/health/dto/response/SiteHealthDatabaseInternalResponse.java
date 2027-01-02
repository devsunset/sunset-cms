package com.sunset.cms.author.system.health.dto.response;

/** DB 점검 조회 행. 쿼리 응답과 활성 연결 수를 함께 확인한다. */
public record SiteHealthDatabaseInternalResponse(
        Integer probe,
        String databaseName,
        Long activeConnections) {
}
