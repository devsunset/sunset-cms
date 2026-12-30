package com.sunset.cms.author.site.geo.dto.response;

import java.util.Map;

/** cms_site_seo_geo_config 행(사이트 기본 URL·발행자명 추출용). */
public record SeoGeoConfigInternalResponse(Map<String, Object> configJson) {
}
