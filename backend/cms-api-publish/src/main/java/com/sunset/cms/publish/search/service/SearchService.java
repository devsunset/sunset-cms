package com.sunset.cms.publish.search.service;

import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.elasticsearch.ElasticsearchIndexService;
import com.sunset.cms.publish.search.dto.response.SearchHitResponse;
import org.springframework.stereotype.Service;

/**
 * SearchService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
@Service
public class SearchService {

    private static final int MAX_PAGE_SIZE = 100;

    private final ElasticsearchIndexService esIndexService;

    public SearchService(ElasticsearchIndexService esIndexService) {
        this.esIndexService = esIndexService;
    }

    public SearchResult<SearchHitResponse> search(String query, int page, int size) {
        page = CommonUtil.normalizePage(page);
        size = normalizePageSize(size);
        SearchResult<java.util.Map<String, Object>> result = esIndexService.searchContent(query, page, size);
        return SearchResult.of(
                result.total(),
                result.page(),
                result.size(),
                result.items().stream().map(SearchHitResponse::from).toList());
    }

    /** 기존 컨트롤러와 동일: 비정상 size는 상한으로 맞춤. */
    private static int normalizePageSize(int size) {
        if (size <= 0 || size > MAX_PAGE_SIZE) {
            return MAX_PAGE_SIZE;
        }
        return size;
    }
}
