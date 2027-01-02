package com.sunset.cms.author.site.cdn.dto.request;

import jakarta.validation.constraints.Size;
import java.util.List;

/** 수동 purge 요청. paths가 비어 있으면 홈·사이트맵을 무효화한다. */
public record CdnPurgeRequest(
        @Size(max = 50) List<@Size(max = 1000) String> paths,
        @Size(max = 200) String slug) {}
