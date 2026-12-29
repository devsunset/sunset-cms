package com.sunset.cms.publish.seo.service;

import com.sunset.cms.publish.seo.dto.response.SeoArtifactStatusResponse;
import com.sunset.cms.publish.seo.dto.response.SeoStatusResponse;
import com.sunset.cms.publish.seo.dto.row.SeoArtifactRow;
import com.sunset.cms.publish.seo.mapper.SeoArtifactPublishMapper;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
@RequiredArgsConstructor
/**
 * SeoPublicFileService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class SeoPublicFileService {

    private static final String SITE_KEY = "DEFAULT";
    private static final String DEFAULT_ARTIFACT_KEY = "default";
    private static final String ARTIFACT_SITEMAP_PART = "SITEMAP_PART_XML";
    private static final String ARTIFACT_SITEMAP_INDEX = "SITEMAP_INDEX_XML";
    private static final String ARTIFACT_ROBOTS = "ROBOTS_TXT";
    private static final String ARTIFACT_AI = "AI_TXT";
    private static final String ARTIFACT_LLM = "LLM_TXT";
    private static final String DEFAULT_EMPTY_SITEMAP_URLSET =
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"></urlset>\n";
    private static final String DEFAULT_EMPTY_SITEMAP_INDEX =
            "<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n<sitemapindex xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\"></sitemapindex>\n";
    private static final String DEFAULT_AI_TXT = "User-agent: *\nAllow: /\n";
    private static final String DEFAULT_LLM_TXT = "# Site LLM Guide\n\nNo data.\n";

    private final SeoArtifactPublishMapper seoArtifactPublishMapper;
    private final ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider;

    @Transactional(readOnly = true)
    public String getSitemapXml(Integer part) {
        if (part != null && part > 0) {
            return getArtifactContent(
                    ARTIFACT_SITEMAP_PART,
                    "part-" + part,
                    DEFAULT_EMPTY_SITEMAP_URLSET).content();
        }
        return getArtifactContent(
                ARTIFACT_SITEMAP_INDEX,
                DEFAULT_ARTIFACT_KEY,
                DEFAULT_EMPTY_SITEMAP_INDEX).content();
    }

    @Transactional(readOnly = true)
    public String getRobotsTxt(String hostBase) {
        String fallback = "User-agent: *\nAllow: /\nSitemap: " + hostBase + "/sitemap.xml\n";
        return getArtifactContent(ARTIFACT_ROBOTS, DEFAULT_ARTIFACT_KEY, fallback).content();
    }

    @Transactional(readOnly = true)
    public String getAiTxt() {
        return getArtifactContent(ARTIFACT_AI, DEFAULT_ARTIFACT_KEY, DEFAULT_AI_TXT).content();
    }

    @Transactional(readOnly = true)
    public String getLlmTxt() {
        return getArtifactContent(ARTIFACT_LLM, DEFAULT_ARTIFACT_KEY, DEFAULT_LLM_TXT).content();
    }

    @Transactional(readOnly = true)
    public SeoStatusResponse getStatus() {
        Map<String, SeoArtifactRow> rowsByKey = seoArtifactPublishMapper.selectBySiteKey(SITE_KEY).stream()
                .collect(Collectors.toMap(
                        row -> buildCompositeKey(row.artifactType(), row.artifactKey()),
                        Function.identity(),
                        (left, right) -> left));
        List<SeoArtifactStatusResponse> artifacts = new ArrayList<>();
        artifacts.add(buildStatus(ARTIFACT_SITEMAP_INDEX, DEFAULT_ARTIFACT_KEY, rowsByKey));
        artifacts.add(buildStatus(ARTIFACT_ROBOTS, DEFAULT_ARTIFACT_KEY, rowsByKey));
        artifacts.add(buildStatus(ARTIFACT_AI, DEFAULT_ARTIFACT_KEY, rowsByKey));
        artifacts.add(buildStatus(ARTIFACT_LLM, DEFAULT_ARTIFACT_KEY, rowsByKey));

        for (SeoArtifactRow row : rowsByKey.values()) {
            if (ARTIFACT_SITEMAP_PART.equals(row.artifactType())) {
                artifacts.add(buildStatus(ARTIFACT_SITEMAP_PART, row.artifactKey(), rowsByKey));
            }
        }
        return new SeoStatusResponse(artifacts);
    }

    private SeoArtifactStatusResponse buildStatus(
            String artifactType, String artifactKey, Map<String, SeoArtifactRow> rowsByKey) {
        ArtifactContent resolved = getArtifactContent(artifactType, artifactKey, "");
        SeoArtifactRow row = rowsByKey.get(buildCompositeKey(artifactType, artifactKey));
        String checksum = row != null ? row.checksum() : null;
        return new SeoArtifactStatusResponse(
                artifactType,
                artifactKey,
                row != null ? row.generatedAt() : null,
                checksum,
                resolved.redisHit(),
                resolved.source());
    }

    private ArtifactContent getArtifactContent(String artifactType, String artifactKey, String fallback) {
        StringRedisTemplate template = stringRedisTemplateProvider.getIfAvailable();
        boolean redisFailed = false;
        if (template != null) {
            try {
                String cached = template.opsForValue().get(redisKey(artifactType, artifactKey));
                if (cached != null && !cached.isBlank()) {
                    return new ArtifactContent(cached, true, "REDIS");
                }
            } catch (RuntimeException e) {
                // Redis 중단 시 sitemap/robots 등 공개 파일 조회가 실패하지 않도록 DB로 폴백한다.
                redisFailed = true;
                log.warn("[SEO-CACHE] redis get failed, falling back to DB type={} key={} cause={}",
                        artifactType, artifactKey, String.valueOf(e));
            }
        }
        SeoArtifactRow row = seoArtifactPublishMapper.selectBySiteKeyTypeAndKey(SITE_KEY, artifactType, artifactKey);
        if (row != null && row.contentText() != null && !row.contentText().isBlank()) {
            if (template != null && !redisFailed) {
                try {
                    template.opsForValue().set(redisKey(artifactType, artifactKey), row.contentText());
                } catch (RuntimeException e) {
                    log.warn("[SEO-CACHE] redis set failed type={} key={} cause={}",
                            artifactType, artifactKey, String.valueOf(e));
                }
            }
            return new ArtifactContent(row.contentText(), false, "DB");
        }
        return new ArtifactContent(fallback, false, "FALLBACK");
    }

    private static String redisKey(String artifactType, String artifactKey) {
        return "cms:seo:" + SITE_KEY + ":" + artifactType + ":" + artifactKey;
    }

    private static String buildCompositeKey(String artifactType, String artifactKey) {
        return artifactType + "||" + artifactKey;
    }

    private record ArtifactContent(
            String content,
            boolean redisHit,
            String source) {}
}

