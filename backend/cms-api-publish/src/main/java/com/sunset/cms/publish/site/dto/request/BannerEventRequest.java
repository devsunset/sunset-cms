package com.sunset.cms.publish.site.dto.request;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * BannerEventRequest 레코드.
 *
 * 배너 노출·클릭 기록 요청. visitorKey는 브라우저가 만든 익명 식별자이며
 * 개인정보를 담지 않는다. A/B 그룹·변형은 서버가 배너 행에서 복사하므로
 * 클라이언트 값을 신뢰하지 않는다.
 */
public record BannerEventRequest(
        @NotBlank @Pattern(regexp = "IMPRESSION|CLICK", message = "eventType은 IMPRESSION 또는 CLICK이어야 합니다.")
        String eventType,
        @Size(max = 10) @Pattern(regexp = "(?i)[a-z]{2}(-[a-z]{2})?", message = "locale 형식이 올바르지 않습니다.")
        String locale,
        @Pattern(regexp = "MOBILE|TABLET|DESKTOP", message = "device는 MOBILE, TABLET, DESKTOP 중 하나여야 합니다.")
        String device,
        @Size(max = 64) @Pattern(regexp = "[A-Za-z0-9-]{8,64}", message = "visitorKey 형식이 올바르지 않습니다.")
        String visitorKey) {}
