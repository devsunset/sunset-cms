package com.sunset.cms.publish.search.service;

import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.elasticsearch.ElasticsearchIndexService;
import com.sunset.cms.publish.search.dto.response.SearchHitResponse;
import org.springframework.stereotype.Service;

@Service
public class SearchService {

    private static final int MAX_PAGE_SIZE = 100;

    private final ElasticsearchIndexService esIndexService;

    public SearchService(ElasticsearchIndexService esIndexService) {
        this.esIndexService = esIndexService;
    }

    public SearchResultResponse<SearchHitResponse> search(String query, int page, int size) {
        page = CommonUtil.normalizePage(page);
        size = normalizePageSize(size);
        SearchResultResponse<java.util.Map<String, Object>> result = esIndexService.searchContent(query, page, size);
        return SearchResultResponse.of(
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
