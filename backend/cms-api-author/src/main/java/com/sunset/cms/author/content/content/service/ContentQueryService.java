package com.sunset.cms.author.content.content.service;

import com.sunset.cms.author.content.content.dto.request.ContentListFilterInternalRequest;
import com.sunset.cms.author.content.content.dto.request.ContentListRequest;
import com.sunset.cms.author.content.content.mapper.ContentMapper;
import com.sunset.cms.common.config.RedisCacheConfiguration;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.common.util.ContentSlug;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 콘텐츠 단건·목록 조회 전용 서비스이다. */
@Service
@RequiredArgsConstructor
public class ContentQueryService {

    private static final int MAX_PAGE_SIZE = 250;

    private final ContentMapper contentMapper;

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public ContentResponse findById(Long id) {
        ContentResponse content = ContentResponse.from(contentMapper.selectById(id));
        if (content == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
        return content;
    }

    @Transactional(readOnly = true)
    public ContentResponse findBySlug(String rawSlug) {
        String slug = ContentSlug.normalize(rawSlug);
        if (slug == null || !ContentSlug.isValidFormat(slug) || ContentSlug.isReservedPath(slug)) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_INVALID);
        }
        ContentResponse content = ContentResponse.from(contentMapper.selectBySlug(slug));
        if (content == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
        return content;
    }

    @Transactional(readOnly = true)
    public ContentResponse findLiveBySlug(String rawSlug) {
        String slug = ContentSlug.normalize(rawSlug);
        if (slug == null || !ContentSlug.isValidFormat(slug) || ContentSlug.isReservedPath(slug)) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_INVALID);
        }
        ContentResponse content = ContentResponse.from(contentMapper.selectLiveBySlug(slug));
        if (content == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
        return content;
    }

    /**
     * 마스터({@code cms_content})만 id로 조회. 서비스 상태(미발행 등)와 무관하며 리비전 스냅샷을 섞지 않는다.
     */
    @Transactional(readOnly = true)
    public ContentResponse findLiveById(Long id) {
        ContentResponse content = ContentResponse.from(contentMapper.selectLiveById(id));
        if (content == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
        return content;
    }

    @Transactional(readOnly = true)
    public ContentResponse findActiveRevisionBySlug(String rawSlug) {
        String slug = ContentSlug.normalize(rawSlug);
        if (slug == null || !ContentSlug.isValidFormat(slug) || ContentSlug.isReservedPath(slug)) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_INVALID);
        }
        ContentResponse content = ContentResponse.from(contentMapper.selectActiveRevisionBySlug(slug));
        if (content == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
        return content;
    }

    /**
     * 활성 작업 리비전만 마스터 콘텐츠 id로 조회. 슬러그 없이 목록·결재 등에서 id만 알 때 미리보기용.
     */
    @Transactional(readOnly = true)
    public ContentResponse findActiveRevisionByContentId(Long id) {
        ContentResponse content = ContentResponse.from(contentMapper.selectActiveRevisionAsContentByContentId(id));
        if (content == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
        return content;
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<ContentResponse> findAll(ContentListRequest req) {
        int page = CommonUtil.normalizePage(req.page());
        int size = CommonUtil.normalizePageSize(req.size(), MAX_PAGE_SIZE, 20);
        ContentListFilterInternalRequest filter = new ContentListFilterInternalRequest(
                req.id(),
                req.siteNodeId(),
                req.includeDescendants(),
                req.taxonomyId(),
                CommonUtil.blankToNull(req.mappingFilter()),
                CommonUtil.blankToNull(req.q()),
                CommonUtil.blankToNull(req.title()),
                CommonUtil.blankToNull(req.slug()),
                CommonUtil.blankToNull(req.author()),
                CommonUtil.blankToNull(req.status()),
                CommonUtil.blankToNull(req.serviceStatus()),
                req.serviceStatusAtFrom(),
                req.serviceStatusAtTo(),
                CommonUtil.blankToNull(req.workflowStatus()),
                req.workflowStatusAtFrom(),
                req.workflowStatusAtTo(),
                CommonUtil.blankToNull(req.serviceStatusActor()),
                CommonUtil.blankToNull(req.workflowStatusActor()));
        List<ContentResponse> items = ContentResponse.fromList(contentMapper.selectAll(
                page * size, size, filter, req.sortBy(), req.sortDir()));
        long total = contentMapper.countAll(filter);
        // 마지막 페이지 너머를 조회해도 전체 건수는 그대로 알려야 페이지네이션이 깨지지 않는다.
        return SearchResultResponse.of(total, page, size, items != null ? items : List.of());
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<ContentResponse> findPendingApprovals(
            int page, int size, String q, String sortBy, String sortDir) {
        page = CommonUtil.normalizePage(page);
        size = CommonUtil.normalizePageSize(size, MAX_PAGE_SIZE, 20);
        String keyword = CommonUtil.blankToNull(q);
        List<ContentResponse> items = ContentResponse.fromList(contentMapper.selectPendingApprovals(
                page * size, size, keyword, CommonUtil.blankToNull(sortBy), CommonUtil.blankToNull(sortDir)));
        long total = contentMapper.countPendingApprovals(keyword);
        // 검색 결과 전체 건수는 현재 페이지가 비어도 그대로 알려야 페이지네이션이 깨지지 않는다.
        return SearchResultResponse.of(total, page, size, items != null ? items : List.of());
    }

}
