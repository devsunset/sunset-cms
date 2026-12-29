package com.sunset.cms.author.geo.dto.row;

import java.util.Map;

/** cms_site_seo_geo_config 행(사이트 기본 URL·발행자명 추출용). */
public record SeoGeoConfigRow(Map<String, Object> configJson) {
}
