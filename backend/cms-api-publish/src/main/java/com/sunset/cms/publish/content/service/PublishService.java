package com.sunset.cms.publish.content.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.common.util.ContentSlug;
import com.sunset.cms.publish.content.mapper.PublishMapper;
import com.sunset.cms.publish.content.dto.response.ModuleMenuItemResponse;
import com.sunset.cms.publish.content.dto.response.ResolvedPathResponse;
import com.sunset.cms.publish.content.dto.response.SiteTreeNodeResponse;
import com.sunset.cms.publish.content.dto.response.SiteTreeNodeInternalResponse;
import com.sunset.cms.publish.content.dto.response.ModuleMenuInternalResponse;
import com.sunset.cms.publish.content.dto.response.SiteNodeInternalResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.dao.DataAccessException;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Publish 모듈: 발행된 콘텐츠 조회 전용 서비스.
 * <p>
 * 발행/아카이브 등 상태 변경은 Author 모듈에서만 수행한다.
 * </p>
 */
@Service
@Slf4j
@RequiredArgsConstructor
public class PublishService {

    private static final int MAX_PAGE_SIZE = 100;
    private static final String PUB_CACHE_PREFIX = "cms:pub:";
    private static final String KEY_CONTENT_SLUG = PUB_CACHE_PREFIX + "content:slug:";
    private static final String KEY_CONTENT_PATH = PUB_CACHE_PREFIX + "content:path:";
    private static final String KEY_LIST_PATH_PREFIX = PUB_CACHE_PREFIX + "list:pathPrefix:";
    private static final String KEY_MODULES_TOP = PUB_CACHE_PREFIX + "modules:top:DEFAULT";
    private static final String KEY_SITE_TREE = PUB_CACHE_PREFIX + "site:tree:DEFAULT";
    private static final long LIST_CACHE_TTL_SECONDS = 300L;
    private static final long MODULE_CACHE_TTL_SECONDS = 180L;

    private final PublishMapper publishMapper;
    private final ObjectProvider<StringRedisTemplate> stringRedisTemplateProvider;
    private final ObjectMapper objectMapper;
    @Value("${cache.content-ttl-minutes:10}")
    private long contentCacheTtlMinutes;

    /**
     * 슬러그 단건 조회. 조회수(히트) 집계는 {@code POST /api/content/contents/hits} 클라이언트 비콘으로만 수행한다.
     * 캐시 히트 시 수집 누락을 막기 위해 이 메서드에는 {@code @Cacheable}을 두지 않는다.
     */
    @Transactional(readOnly = true)
    public ContentResponse findPublishedBySlug(String slugParam) {
        String slug = ContentSlug.normalize(slugParam);
        if (slug == null || slug.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "슬러그가 필요합니다.");
        }
        String key = KEY_CONTENT_SLUG + slug;
        ContentResponse content = readThrough(
                key,
                new TypeReference<>() {},
                () -> ContentResponse.from(publishMapper.selectPublishedBySlug(slug)));
        if (content == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
        return content;
    }

    /**
     * 발행 목록(페이지). <b>조회수 집계 대상이 아님</b> — 조회 수는 클라이언트 비콘으로만 기록한다.
     */
    @Transactional(readOnly = true)
    public SearchResultResponse<ContentResponse> findAllPublished(int page, int size) {
        return findAllPublished(page, size, null);
    }

    /** locale(ko/en)이 있으면 해당 언어 콘텐츠만 반환한다(미지정 언어는 ko로 간주). */
    @Transactional(readOnly = true)
    public SearchResultResponse<ContentResponse> findAllPublished(int page, int size, String locale) {
        int normalizedPage = CommonUtil.normalizePage(page);
        int normalizedSize = normalizePageSize(size);
        String lang = locale != null && locale.trim().toLowerCase(java.util.Locale.ROOT)
                .matches("[a-z]{2}") ? locale.trim().toLowerCase(java.util.Locale.ROOT) : null;
        String key = KEY_LIST_PATH_PREFIX + "ALL:page:" + normalizedPage + ":size:" + normalizedSize
                + ":locale:" + (lang == null ? "all" : lang) + ":sort:updatedAt-desc";
        return readThrough(
                key,
                new TypeReference<>() {},
                () -> {
                    int offset = normalizedPage * normalizedSize;
                    List<ContentResponse> items = ContentResponse.fromList(lang == null
                            ? publishMapper.selectAllPublished(offset, normalizedSize)
                            : publishMapper.selectAllPublishedByLocale(offset, normalizedSize, lang));
                    long total = lang == null
                            ? publishMapper.countAllPublished()
                            : publishMapper.countAllPublishedByLocale(lang);
                    // 범위 초과 페이지에서도 전체 건수는 실제 total을 유지한다(빈 상태 위장 방지).
                    return SearchResultResponse.of(total, normalizedPage, normalizedSize,
                            items == null ? List.of() : items);
                });
    }

    /**
     * 경로 prefix 목록. <b>조회수 집계 대상이 아님</b>.
     */
    @Transactional(readOnly = true)
    public SearchResultResponse<ContentResponse> findPublishedByPathPrefix(String rawPath, int page, int size) {
        return findPublishedByPathPrefix(rawPath, page, size, null);
    }

    /** locale(ko/en)이 있으면 해당 언어 콘텐츠만 반환한다. */
    @Transactional(readOnly = true)
    public SearchResultResponse<ContentResponse> findPublishedByPathPrefix(String rawPath, int page, int size, String locale) {
        int normalizedPage = CommonUtil.normalizePage(page);
        int normalizedSize = normalizePageSize(size);
        String normalized = normalizePath(rawPath);
        String lang = locale != null && locale.trim().toLowerCase(java.util.Locale.ROOT)
                .matches("[a-z]{2}") ? locale.trim().toLowerCase(java.util.Locale.ROOT) : null;
        String key = KEY_LIST_PATH_PREFIX + normalized + ":page:" + normalizedPage + ":size:" + normalizedSize
                + ":locale:" + (lang == null ? "all" : lang) + ":sort:updatedAt-desc";
        return readThrough(
                key,
                new TypeReference<>() {},
                () -> {
                    int offset = normalizedPage * normalizedSize;
                    List<ContentResponse> items =
                            ContentResponse.fromList(publishMapper.selectPublishedByPathPrefix(normalized, offset, normalizedSize, lang));
                    long total = publishMapper.countPublishedByPathPrefix(normalized, lang);
                    // 범위 초과 페이지에서도 전체 건수는 실제 total을 유지한다(빈 상태 위장 방지).
                    return SearchResultResponse.of(total, normalizedPage, normalizedSize,
                            items == null ? List.of() : items);
                });
    }

    @Transactional(readOnly = true)
    public List<ModuleMenuItemResponse> findTopLevelModuleMenus() {
        return readThrough(
                KEY_MODULES_TOP,
                new TypeReference<>() {},
                () -> {
                    List<ModuleMenuInternalResponse> rows = publishMapper.selectTopLevelModuleMenus();
                    if (rows == null || rows.isEmpty()) {
                        return List.of();
                    }
                    List<ModuleMenuItemResponse> menus = new ArrayList<>(rows.size());
                    for (ModuleMenuInternalResponse row : rows) {
                        menus.add(new ModuleMenuItemResponse(
                                row.id(),
                                row.name(),
                                row.path(),
                                row.bindingRef()
                        ));
                    }
                    return menus;
                });
    }

    /**
     * 공개 메뉴 트리: ACTIVE 사이트 노드 전체를 평면 목록으로 반환한다.
     * 메가메뉴(2~3단계)·LNB·사이트맵·브레드크럼은 프론트가 parentId로 조립한다.
     */
    @Transactional(readOnly = true)
    public List<SiteTreeNodeResponse> findSiteTree() {
        return readThrough(
                KEY_SITE_TREE,
                new TypeReference<>() {},
                () -> {
                    List<SiteTreeNodeInternalResponse> rows = publishMapper.selectSiteTree();
                    if (rows == null || rows.isEmpty()) {
                        return List.of();
                    }
                    List<SiteTreeNodeResponse> nodes = new ArrayList<>(rows.size());
                    for (SiteTreeNodeInternalResponse row : rows) {
                        nodes.add(new SiteTreeNodeResponse(
                                row.id(),
                                row.parentId(),
                                row.name(),
                                row.path(),
                                row.nodeRole(),
                                row.bindingType(),
                                row.bindingRef(),
                                row.sortOrder(),
                                row.nameI18n()
                        ));
                    }
                    return nodes;
                });
    }

    @Transactional(readOnly = true)
    public ResolvedPathResponse resolveByPath(String rawPath) {
        String normalized = normalizePath(rawPath);
        String key = KEY_CONTENT_PATH + normalized;
        ResolvedPathResponse resolved = readThrough(
                key,
                new TypeReference<>() {},
                () -> {
                    SiteNodeInternalResponse node = publishMapper.selectSiteNodeByPath(normalized);
                    if (node == null) {
                        return tryResolvePublishedUnderParentPath(normalized);
                    }
                    Long siteNodeId = node.id();
                    String bindingType = node.bindingType();
                    ContentResponse content = null;
                    if ("CMS_CONTENT".equals(bindingType) && siteNodeId != null) {
                        // bindingRef(slug-segment)가 지정한 글을 연다. 비어 있는 레거시 노드만 최신 글로 폴백.
                        String ref = node.bindingRef() == null ? "" : node.bindingRef().trim();
                        content = ContentResponse.from(ref.isEmpty()
                                ? publishMapper.selectPublishedBySiteNodeId(siteNodeId)
                                : publishMapper.selectPublishedBySiteNodeIdAndSlug(siteNodeId, ref));
                        if (content == null && !ref.isEmpty()) {
                            // bindingRef가 지정한 글은 노드 연결이 어긋나 있어도
                            // 슬러그로 찾는다(메뉴 링크가 404가 되지 않게).
                            content = ContentResponse.from(publishMapper.selectPublishedBySlug(ref));
                        }
                    }
                    return new ResolvedPathResponse(
                            node.name(),
                            node.nameI18n(),
                            toDisplayPath(normalized),
                            node.nodeRole(),
                            bindingType,
                            node.bindingRef(),
                            node.bindingParams() != null ? node.bindingParams() : Map.of(),
                            content
                    );
                });
        if (resolved == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
        return resolved;
    }

    /**
     * 사이트 트리에 {@code menu1/test} 같은 LEAF 노드가 없어도, Author는 콘텐츠를 부모 모듈 노드(menu1)에만
     * 매단다({@code site_node_id} + 마지막 slug). 그 경우 전체 경로로 발행 콘텐츠를 찾는다.
     */
    private ResolvedPathResponse tryResolvePublishedUnderParentPath(String fullPath) {
        int lastSlash = fullPath.lastIndexOf('/');
        if (lastSlash <= 0) {
            return null;
        }
        String parentPath = fullPath.substring(0, lastSlash);
        String rawSegment = fullPath.substring(lastSlash + 1);
        String slug = ContentSlug.normalize(rawSegment);
        if (slug == null || !ContentSlug.isValidFormat(slug) || ContentSlug.isReservedPath(slug)) {
            return null;
        }
        SiteNodeInternalResponse parent = publishMapper.selectSiteNodeByPath(parentPath);
        if (parent == null) {
            return null;
        }
        ContentResponse content = ContentResponse.from(publishMapper.selectPublishedBySiteNodeIdAndSlug(parent.id(), slug));
        if (content == null) {
            return null;
        }
        return new ResolvedPathResponse(
                content.title(),
                null,
                toDisplayPath(fullPath),
                "LEAF_CMS",
                "CMS_CONTENT",
                Long.toString(content.id()),
                Map.of(),
                content
        );
    }

    /**
     * DB(cms_site_node.path)와 동일: 선행 {@code /} 없음, 루트는 빈 문자열.
     * 요청 URL 경로({@code /}, {@code /saving})를 저장 형식으로 맞춘다.
     */
    private static String normalizePath(String rawPath) {
        if (rawPath == null || rawPath.isBlank()) {
            return "";
        }
        String normalized = rawPath.trim().replace('\\', '/');
        while (normalized.contains("//")) {
            normalized = normalized.replace("//", "/");
        }
        while (normalized.startsWith("/")) {
            normalized = normalized.substring(1);
        }
        while (normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        normalized = stripPublicPathSuffix(normalized);
        return normalized;
    }

    /** 공개 URL 접미사(예: `.html`) — 프론트 `NEXT_PUBLIC_PATH_SUFFIX`와 맞춤. */
    private static String stripPublicPathSuffix(String path) {
        if (path == null || path.isEmpty()) {
            return path;
        }
        if (path.endsWith(".html")) {
            return path.substring(0, path.length() - ".html".length());
        }
        return path;
    }

    /** 컨트롤러와 동일 규칙: 비정상 size는 상한으로 맞춤. */
    private static int normalizePageSize(int size) {
        if (size <= 0 || size > MAX_PAGE_SIZE) {
            return MAX_PAGE_SIZE;
        }
        return size;
    }

    /** API 응답용: 루트는 {@code /}, 그 외는 {@code /} + 세그먼트. */
    private static String toDisplayPath(String dbPath) {
        if (dbPath == null || dbPath.isEmpty()) {
            return "/";
        }
        return "/" + dbPath;
    }

    // total_count 윈도우 계산 대신: list + count를 분리한다.

    private <T> T readThrough(String key, TypeReference<T> typeRef, Supplier<T> dbLoader) {
        StringRedisTemplate template = stringRedisTemplateProvider.getIfAvailable();
        CacheRead<T> cached = readFromCache(template, key, typeRef);
        if (cached.value() != null) {
            return cached.value();
        }
        T loaded = dbLoader.get();
        // Redis 중단이 확인된 요청에서는 쓰기까지 시도해 타임아웃을 한 번 더 기다리지 않는다.
        if (!cached.redisFailed()) {
            writeToCache(template, key, loaded);
        }
        return loaded;
    }

    /** 캐시 읽기 결과. {@code redisFailed}면 값 없음이 미스가 아니라 Redis 장애이므로 DB 폴백 후 쓰기를 생략한다. */
    private record CacheRead<T>(T value, boolean redisFailed) {}

    private long resolveTtlSeconds(String key) {
        if (key.startsWith(KEY_LIST_PATH_PREFIX)) {
            return LIST_CACHE_TTL_SECONDS;
        }
        if (KEY_MODULES_TOP.equals(key) || KEY_SITE_TREE.equals(key)) {
            return MODULE_CACHE_TTL_SECONDS;
        }
        return Math.max(60L, contentCacheTtlMinutes * 60L);
    }

    private <T> CacheRead<T> readFromCache(StringRedisTemplate template, String key, TypeReference<T> typeRef) {
        if (template == null) {
            return new CacheRead<>(null, false);
        }
        String cached;
        try {
            cached = template.opsForValue().get(key);
        } catch (RuntimeException e) {
            // 수동 StringRedisTemplate 경로는 CacheErrorHandler(Spring Cache 추상화 전용)가
            // 적용되지 않으므로 여기서 직접 격리한다. Redis 중단 시 예외를 전파하지 않고
            // 캐시 미스로 처리해 DB 조회로 폴백한다(공개 조회 지속).
            log.warn("[PUBLISH-CACHE] redis get failed, falling back to DB key={} cause={}", key, String.valueOf(e));
            return new CacheRead<>(null, true);
        }
        if (cached == null || cached.isBlank()) {
            return new CacheRead<>(null, false);
        }
        try {
            return new CacheRead<>(objectMapper.readValue(cached, typeRef), false);
        } catch (JsonProcessingException e) {
            log.warn("[PUBLISH-CACHE] cached payload parse failed key={}", key, e);
            return new CacheRead<>(null, false);
        }
    }

    private <T> void writeToCache(StringRedisTemplate template, String key, T loaded) {
        if (template == null || loaded == null) {
            return;
        }
        try {
            template.opsForValue().set(
                    key,
                    objectMapper.writeValueAsString(loaded),
                    Duration.ofSeconds(resolveTtlSeconds(key)));
        } catch (JsonProcessingException e) {
            log.warn("[PUBLISH-CACHE] serialize for cache failed key={}", key, e);
        } catch (DataAccessException e) {
            log.warn("[PUBLISH-CACHE] redis set failed key={}", key, e);
        } catch (RuntimeException e) {
            log.warn("[PUBLISH-CACHE] set failed key={}", key, e);
        }
    }
}
