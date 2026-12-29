package com.sunset.cms.author.content.content.dto.request;

import jakarta.validation.constraints.NotNull;
import java.time.LocalDateTime;

/**
 * ContentScheduleRequest 레코드.
 *
 * 예약 발행 요청. scheduledPublishAt은 서버 시각 기준 미래여야 한다.
 */
public record ContentScheduleRequest(
        @NotNull(message = "예약 발행 시각은 필수입니다.")
        LocalDateTime scheduledPublishAt
) {}
