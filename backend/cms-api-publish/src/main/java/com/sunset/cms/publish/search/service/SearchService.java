package com.sunset.cms.publish.search.service;

import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.config.SearchEngineProperties;
import com.sunset.cms.infra.siteconfig.SiteFeature;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import com.sunset.cms.infra.elasticsearch.ElasticsearchIndexService;
import com.sunset.cms.publish.search.dto.response.PostgresSearchInternalResponse;
import com.sunset.cms.publish.search.mapper.PostgresSearchMapper;
import com.sunset.cms.publish.search.dto.response.SearchHitResponse;
import org.springframework.stereotype.Service;

@Service
public class SearchService {

    private static final int MAX_PAGE_SIZE = 100;

    private final ElasticsearchIndexService esIndexService;
    private final SearchEngineProperties searchEngine;
    private final PostgresSearchMapper postgresSearchMapper;
    private final SiteConfigService siteConfigService;

    public SearchService(
            ElasticsearchIndexService esIndexService,
            SearchEngineProperties searchEngine,
            PostgresSearchMapper postgresSearchMapper,
            SiteConfigService siteConfigService) {
        this.esIndexService = esIndexService;
        this.searchEngine = searchEngine;
        this.postgresSearchMapper = postgresSearchMapper;
        this.siteConfigService = siteConfigService;
    }

    public SearchResultResponse<SearchHitResponse> search(String query, int page, int size) {
        // 사이트 설정에서 검색을 끄면 API 자체를 403으로 막는다.
        siteConfigService.requireEnabled(SiteFeature.SEARCH);
        page = CommonUtil.normalizePage(page);
        size = normalizePageSize(size);
        if (searchEngine.isPostgres()) {
            return postgresSearch(query, page, size);
        }
        SearchResultResponse<java.util.Map<String, Object>> result = esIndexService.searchContent(query, page, size);
        return SearchResultResponse.of(
                result.total(),
                result.page(),
                result.size(),
                result.items().stream().map(SearchHitResponse::from).toList());
    }

    /** Elasticsearch를 끈 설치의 PostgreSQL 직접 검색. 응답 형태는 ES 경로와 같다. */
    private SearchResultResponse<SearchHitResponse> postgresSearch(String query, int page, int size) {
        String normalized = query == null ? "" : query.trim();
        if (normalized.isEmpty()) {
            return SearchResultResponse.of(0L, page, size, java.util.List.of());
        }
        if (normalized.length() > 200) {
            normalized = normalized.substring(0, 200);
        }
        long total = postgresSearchMapper.count(normalized);
        java.util.List<SearchHitResponse> items = postgresSearchMapper
                .search(normalized, page * size, size)
                .stream().map(SearchService::toHit).toList();
        return SearchResultResponse.of(total, page, size, items);
    }

    private static SearchHitResponse toHit(PostgresSearchInternalResponse row) {
        return new SearchHitResponse(
                row.id(), row.title(), row.slug(), row.summary(), row.summary(),
                row.status(), null, row.createdAt());
    }

    /** 기존 컨트롤러와 동일: 비정상 size는 상한으로 맞춤. */
    private static int normalizePageSize(int size) {
        if (size <= 0 || size > MAX_PAGE_SIZE) {
            return MAX_PAGE_SIZE;
        }
        return size;
    }
}
