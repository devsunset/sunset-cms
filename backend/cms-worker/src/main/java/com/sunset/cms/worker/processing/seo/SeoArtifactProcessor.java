package com.sunset.cms.worker.processing.seo;

import com.sunset.cms.worker.processing.seo.dto.response.PublishedUrlInternalResponse;
import com.sunset.cms.worker.processing.seo.dto.response.RecentContentInternalResponse;
import com.sunset.cms.worker.processing.seo.dto.response.SeoConfigInternalResponse;
import com.sunset.cms.worker.processing.seo.mapper.SeoArtifactMapper;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Slf4j
public class SeoArtifactProcessor {

    private static final String DEFAULT_SITE_KEY = "DEFAULT";
    private static final String DEFAULT_ARTIFACT_KEY = "default";
    private static final String ARTIFACT_SITEMAP = "SITEMAP_XML";
    private static final String ARTIFACT_SITEMAP_INDEX = "SITEMAP_INDEX_XML";
    private static final String ARTIFACT_SITEMAP_PART = "SITEMAP_PART_XML";
    private static final String ARTIFACT_ROBOTS = "ROBOTS_TXT";
    private static final String ARTIFACT_AI = "AI_TXT";
    private static final String ARTIFACT_LLM = "LLM_TXT";
    private static final int DEFAULT_SITEMAP_CHUNK_SIZE = 5000;
    private static final String CONFIG_KEY_ROBOTS_TXT = "robotsTxt";
    private static final String CONFIG_KEY_ROBOTS_HOST = "robotsHost";
    private static final String CONFIG_KEY_AI_TXT = "aiTxt";
    private static final String ROBOTS_HOST_PREFIX = "Host: ";

    private final SeoArtifactMapper seoArtifactMapper;
    private final ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider;
    private final SeoArtifactProcessor self;

    public SeoArtifactProcessor(
            SeoArtifactMapper seoArtifactMapper,
            ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider,
            @Lazy SeoArtifactProcessor self) {
        this.seoArtifactMapper = seoArtifactMapper;
        this.stringRedisTemplateProvider = stringRedisTemplateProvider;
        this.self = self;
    }

    @Value("${cms.publish.site-url:}")
    private String siteUrl;

    /** 공개 URL 접미사 — 프론트 NEXT_PUBLIC_PATH_SUFFIX와 같은 값으로 맞춘다. 빈 값이면 접미사 없음. */
    @Value("${cms.publish.path-suffix:${CMS_PUBLIC_PATH_SUFFIX:.html}}")
    private String publicPathSuffix = ".html";

    @Value("${cms.worker.daemon.seo-artifact.recent-content-limit:20}")
    private int recentContentLimit;

    @Transactional
    public void rebuildAllArtifacts() {
        SeoConfigInternalResponse config = loadConfig();
        try {
            validateSeoConfig(config);
        } catch (IllegalArgumentException e) {
            log.warn("[SEO-ARTIFACT] invalid config: {}", e.getMessage());
            return;
        }
        SitemapBuildResult sitemapBuildResult = buildSitemap(config);
        persistSitemapArtifacts(config.version(), sitemapBuildResult);
        String robots = buildRobotsTxt(config, normalizeBaseUrl(resolveSiteBaseUrl(config, siteUrl)));
        String aiTxt = buildAiTxt(config);
        String llmTxt = buildLlmTxt(config);
        persistArtifact(DEFAULT_SITE_KEY, ARTIFACT_ROBOTS, robots, config.version());
        persistArtifact(DEFAULT_SITE_KEY, ARTIFACT_AI, aiTxt, config.version());
        persistArtifact(DEFAULT_SITE_KEY, ARTIFACT_LLM, llmTxt, config.version());
    }

    @Transactional
    public void rebuildSitemapOnly() {
        SeoConfigInternalResponse config = loadConfig();
        try {
            validateSeoConfig(config);
        } catch (IllegalArgumentException e) {
            log.warn("[SEO-ARTIFACT] invalid config for sitemap: {}", e.getMessage());
            return;
        }
        SitemapBuildResult sitemapBuildResult = buildSitemap(config);
        persistSitemapArtifacts(config.version(), sitemapBuildResult);
    }

    @Transactional
    public void processPendingRefreshEvents() {
        while (true) {
            Long pendingId = seoArtifactMapper.selectPendingRefreshEventId(DEFAULT_SITE_KEY);
            if (pendingId == null) {
                return;
            }
            self.rebuildAllArtifacts();
            seoArtifactMapper.markRefreshEventProcessed(pendingId);
        }
    }

    private SeoConfigInternalResponse loadConfig() {
        SeoConfigInternalResponse row = seoArtifactMapper.selectSeoConfigBySiteKey(DEFAULT_SITE_KEY);
        if (row != null) {
            return row;
        }
        return new SeoConfigInternalResponse(null, DEFAULT_SITE_KEY, Map.of(), 1L);
    }

    private SitemapBuildResult buildSitemap(SeoConfigInternalResponse config) {
        SitemapOptions options = parseSitemapOptions(config);
        List<PublishedUrlInternalResponse> rows = seoArtifactMapper.selectPublishedUrls();
        String base = normalizeBaseUrl(resolveSiteBaseUrl(config, siteUrl));
        int total = rows.size();
        int chunks = Math.max(1, (int) Math.ceil(total / (double) options.chunkSize()));
        List<String> partXmls = new ArrayList<>(chunks);
        for (int chunkIndex = 0; chunkIndex < chunks; chunkIndex++) {
            int start = chunkIndex * options.chunkSize();
            int end = Math.min(total, start + options.chunkSize());
            List<PublishedUrlInternalResponse> slice = rows.subList(start, end);
            partXmls.add(buildSitemapPartXml(base, slice, options));
        }
        String indexXml = buildSitemapIndexXml(base, partXmls.size());
        return new SitemapBuildResult(indexXml, partXmls);
    }

    private String buildSitemapPartXml(
            String base, List<PublishedUrlInternalResponse> rows, SitemapOptions options) {
        StringBuilder sb = new StringBuilder();
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
        sb.append("<urlset xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n");
        for (PublishedUrlInternalResponse row : rows) {
            String loc = base + normalizePublicPath(row.siteNodePath(), row.slug());
            sb.append("  <url>\n");
            sb.append("    <loc>").append(escapeXml(loc)).append("</loc>\n");
            if (row.updatedAt() != null) {
                sb.append("    <lastmod>")
                        .append(DateTimeFormatter.ISO_OFFSET_DATE_TIME.format(row.updatedAt()))
                        .append("</lastmod>\n");
            }
            if (!options.defaultChangefreq().isBlank()) {
                sb.append("    <changefreq>").append(options.defaultChangefreq()).append("</changefreq>\n");
            }
            if (!options.defaultPriority().isBlank()) {
                sb.append("    <priority>").append(options.defaultPriority()).append("</priority>\n");
            }
            sb.append("  </url>\n");
        }
        sb.append("</urlset>\n");
        return sb.toString();
    }

    private static String buildSitemapIndexXml(String base, int count) {
        StringBuilder sb = new StringBuilder();
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
        sb.append("<sitemapindex xmlns=\"http://www.sitemaps.org/schemas/sitemap/0.9\">\n");
        String now = DateTimeFormatter.ISO_OFFSET_DATE_TIME.format(OffsetDateTime.now(ZoneOffset.UTC));
        for (int i = 1; i <= count; i++) {
            sb.append("  <sitemap>\n");
            sb.append("    <loc>")
                    .append(escapeXml(base))
                    .append("/sitemap.xml?part=")
                    .append(i)
                    .append("</loc>\n");
            sb.append("    <lastmod>").append(now).append("</lastmod>\n");
            sb.append("  </sitemap>\n");
        }
        sb.append("</sitemapindex>\n");
        return sb.toString();
    }

    private String buildRobotsTxt(SeoConfigInternalResponse config, String currentSiteUrl) {
        String base = normalizeBaseUrl(currentSiteUrl);
        Map<String, Object> root = config.configJson() != null ? config.configJson() : Map.of();
        String robotsHost = valueAsString(root.get(CONFIG_KEY_ROBOTS_HOST));
        String configured = valueAsString(root.get(CONFIG_KEY_ROBOTS_TXT));
        if (!configured.isBlank()) {
            if (configured.contains("Sitemap:")) {
                String withNewline = configured.endsWith("\n") ? configured : configured + "\n";
                if (robotsHost.isBlank() || configured.contains(ROBOTS_HOST_PREFIX)) {
                    return withNewline;
                }
                return withNewline + ROBOTS_HOST_PREFIX + robotsHost + "\n";
            }
            String hostLine = robotsHost.isBlank() ? "" : ROBOTS_HOST_PREFIX + robotsHost + "\n";
            return configured + "\nSitemap: " + base + "/sitemap.xml\n" + hostLine;
        }
        String hostLine = robotsHost.isBlank() ? "" : ROBOTS_HOST_PREFIX + robotsHost + "\n";
        return "User-agent: *\nAllow: /\nSitemap: " + base + "/sitemap.xml\n" + hostLine;
    }

    private static String buildAiTxt(SeoConfigInternalResponse config) {
        Map<String, Object> root = config.configJson() != null ? config.configJson() : Map.of();
        String configured = valueAsString(root.get(CONFIG_KEY_AI_TXT));
        if (!configured.isBlank()) {
            return configured.endsWith("\n") ? configured : configured + "\n";
        }
        return "User-agent: *\nAllow: /\n";
    }

    private String buildLlmTxt(SeoConfigInternalResponse config) {
        Map<String, Object> root = config.configJson() != null ? config.configJson() : Map.of();
        String configured = valueAsString(root.get("llmTxtIntro"));
        StringBuilder sb = new StringBuilder();
        sb.append("# Site LLM Guide\n\n");
        if (!configured.isBlank()) {
            sb.append(configured).append("\n\n");
        }
        sb.append("## Recent Contents\n");
        int limit = recentContentLimit > 0 ? recentContentLimit : 20;
        List<RecentContentInternalResponse> rows = seoArtifactMapper.selectRecentPublishedContents(limit);
        if (rows.isEmpty()) {
            sb.append("- No published content yet.\n");
            return sb.toString();
        }
        for (RecentContentInternalResponse row : rows) {
            String path = normalizePublicPath(row.siteNodePath(), row.slug());
            sb.append("- ")
                    .append(row.title() != null ? row.title() : row.slug())
                    .append(" (")
                    .append(path)
                    .append(")\n");
        }
        return sb.toString();
    }

    private void persistSitemapArtifacts(long sourceVersion, SitemapBuildResult result) {
        seoArtifactMapper.deleteSeoArtifactsByType(DEFAULT_SITE_KEY, ARTIFACT_SITEMAP_INDEX);
        seoArtifactMapper.deleteSeoArtifactsByType(DEFAULT_SITE_KEY, ARTIFACT_SITEMAP_PART);
        persistArtifact(DEFAULT_SITE_KEY, ARTIFACT_SITEMAP_INDEX, DEFAULT_ARTIFACT_KEY, result.indexXml(), sourceVersion);
        persistArtifact(DEFAULT_SITE_KEY, ARTIFACT_SITEMAP, DEFAULT_ARTIFACT_KEY, result.indexXml(), sourceVersion);
        int partNumber = 1;
        for (String part : result.partXmls()) {
            persistArtifact(DEFAULT_SITE_KEY, ARTIFACT_SITEMAP_PART, "part-" + partNumber, part, sourceVersion);
            partNumber++;
        }
    }

    private void persistArtifact(
            String siteKey,
            String artifactType,
            String artifactKey,
            String content,
            long sourceVersion) {
        String checksum = sha256(content);
        seoArtifactMapper.upsertSeoArtifact(siteKey, artifactType, artifactKey, content, checksum, sourceVersion, "cms-worker");
        StringRedisTemplate template = stringRedisTemplateProvider.getIfAvailable();
        if (template != null) {
            try {
                template.opsForValue().set(redisKey(siteKey, artifactType, artifactKey), content);
            } catch (RuntimeException e) {
                // Redis는 캐시일 뿐이다. 실패가 DB 저장(같은 트랜잭션)까지 롤백시키면
                // Redis 장애·끔 상태에서 사이트맵이 영원히 비게 된다.
                log.warn("[SEO-ARTIFACT] redis cache set failed type={} key={}: {}",
                        artifactType, artifactKey, e.getMessage());
            }
        }
    }

    private void persistArtifact(
            String siteKey, String artifactType, String content, long sourceVersion) {
        persistArtifact(siteKey, artifactType, DEFAULT_ARTIFACT_KEY, content, sourceVersion);
    }

    private String normalizePublicPath(String siteNodePath, String slug) {
        return withPublicPathSuffix(publicPathWithoutSuffix(siteNodePath, slug));
    }

    private String withPublicPathSuffix(String path) {
        String suffix = publicPathSuffix == null ? "" : publicPathSuffix.trim();
        if (suffix.isEmpty() || "/".equals(path) || path.endsWith(suffix)) {
            return path;
        }
        return path + suffix;
    }

    private static String publicPathWithoutSuffix(String siteNodePath, String slug) {
        String path = siteNodePath != null ? siteNodePath.trim() : "";
        while (path.startsWith("/")) {
            path = path.substring(1);
        }
        while (path.endsWith("/")) {
            path = path.substring(0, path.length() - 1);
        }
        String safeSlug = slug == null ? "" : slug.trim();
        if (path.isEmpty()) {
            return "/" + safeSlug;
        }
        if (safeSlug.isEmpty()) {
            return "/" + path;
        }
        return "/" + path + "/" + safeSlug;
    }

    private static String normalizeBaseUrl(String raw) {
        String base = raw == null ? "" : raw.trim();
        if (base.isEmpty()) {
            return "";
        }
        while (base.endsWith("/")) {
            base = base.substring(0, base.length() - 1);
        }
        return base;
    }

    private static String resolveSiteBaseUrl(SeoConfigInternalResponse config, String fallback) {
        if (config.configJson() == null) {
            return fallback;
        }
        Object value = config.configJson().get("siteBaseUrl");
        if (value instanceof String siteBaseUrl && !siteBaseUrl.isBlank()) {
            return siteBaseUrl.trim();
        }
        return fallback;
    }

    private static String valueAsString(Object value) {
        if (value == null) {
            return "";
        }
        return String.valueOf(value).trim();
    }

    private static String escapeXml(String value) {
        return value
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&apos;");
    }

    private static String sha256(String content) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(content.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder(bytes.length * 2);
            for (byte b : bytes) {
                sb.append(String.format("%02x", b));
            }
            return sb.toString();
        } catch (NoSuchAlgorithmException e) {
            log.warn("[SEO-ARTIFACT] SHA-256 unavailable: {}", e.getMessage());
            return null;
        }
    }

    private static String redisKey(String siteKey, String artifactType, String artifactKey) {
        return "cms:seo:" + siteKey + ":" + artifactType + ":" + artifactKey;
    }

    private static SitemapOptions parseSitemapOptions(SeoConfigInternalResponse config) {
        Map<String, Object> root = config.configJson() != null ? config.configJson() : Map.of();
        Object sitemapObj = root.get("sitemap");
        if (!(sitemapObj instanceof Map<?, ?> sitemapMap)) {
            return new SitemapOptions(DEFAULT_SITEMAP_CHUNK_SIZE, "", "");
        }
        int chunkSize = parseChunkSize(sitemapMap.get("chunkSize"));
        String changefreq = parseString(sitemapMap.get("defaultChangefreq")).toLowerCase();
        String priority = parsePriority(sitemapMap.get("defaultPriority"));
        return new SitemapOptions(chunkSize, changefreq, priority);
    }

    private static int parseChunkSize(Object value) {
        if (value instanceof Number n && n.intValue() > 0) {
            return n.intValue();
        }
        if (value instanceof String s) {
            try {
                int parsed = Integer.parseInt(s.trim());
                return parsed > 0 ? parsed : DEFAULT_SITEMAP_CHUNK_SIZE;
            } catch (NumberFormatException ignored) {
                return DEFAULT_SITEMAP_CHUNK_SIZE;
            }
        }
        return DEFAULT_SITEMAP_CHUNK_SIZE;
    }

    private static String parsePriority(Object value) {
        String raw = parseString(value);
        if (raw.isBlank()) {
            return "";
        }
        try {
            BigDecimal decimal = new BigDecimal(raw);
            if (decimal.compareTo(BigDecimal.ZERO) < 0 || decimal.compareTo(BigDecimal.ONE) > 0) {
                return "";
            }
            return decimal.stripTrailingZeros().toPlainString();
        } catch (NumberFormatException e) {
            return "";
        }
    }

    private static String parseString(Object value) {
        return value instanceof String text ? text.trim() : "";
    }

    private static void validateSeoConfig(SeoConfigInternalResponse config) {
        Map<String, Object> root = config.configJson() != null ? config.configJson() : Map.of();
        validateTextDirective(root.get(CONFIG_KEY_ROBOTS_TXT), CONFIG_KEY_ROBOTS_TXT);
        validateTextDirective(root.get(CONFIG_KEY_AI_TXT), CONFIG_KEY_AI_TXT);
        validateSitemapRange(root.get("sitemap"));
    }

    private static void validateTextDirective(Object value, String field) {
        if (value == null) {
            return;
        }
        if (!(value instanceof String text)) {
            throw new IllegalArgumentException(field + " must be string");
        }
        String trimmed = text.trim();
        if (!trimmed.isBlank() && !trimmed.contains("User-agent:")) {
            throw new IllegalArgumentException(field + " must include User-agent directive");
        }
    }

    private static void validateSitemapRange(Object value) {
        if (value == null) {
            return;
        }
        if (!(value instanceof Map<?, ?> map)) {
            throw new IllegalArgumentException("sitemap must be object");
        }
        int chunkSize = parseChunkSize(map.get("chunkSize"));
        if (chunkSize < 100 || chunkSize > 50000) {
            throw new IllegalArgumentException("sitemap.chunkSize out of range");
        }
    }

    private record SitemapBuildResult(
            String indexXml,
            List<String> partXmls) {}

    private record SitemapOptions(
            int chunkSize,
            String defaultChangefreq,
            String defaultPriority) {}
}

