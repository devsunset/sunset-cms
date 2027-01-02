package com.sunset.cms.author.content.deploy.dto.response;

/** 결재 기한(SLA) 초과·임박 집계 행. */
public record DeployQueueSlaCountInternalResponse(long overdueCount, long dueSoonCount) {
}
