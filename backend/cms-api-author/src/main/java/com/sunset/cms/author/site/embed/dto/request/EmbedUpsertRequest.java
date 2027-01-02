package com.sunset.cms.author.site.embed.dto.request;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;

/** 임베드 등록·수정 입력. 허용 도메인은 호스트명 목록이다(예: www.partner.co.kr, *.partner.co.kr). */
public record EmbedUpsertRequest(
        @NotBlank(message = "임베드 이름을 입력하세요.") @Size(max = 100) String name,
        @NotBlank(message = "발행 콘텐츠 슬러그를 입력하세요.") @Size(max = 300) String contentSlug,
        @Size(min = 1, max = 50, message = "허용 도메인을 1개 이상 입력하세요.")
        List<String> allowedDomains,
        @Size(max = 20) String theme,
        @Min(320) @Max(1200) Integer maxWidthPx,
        Boolean showTitle,
        Boolean enabled) {
}
