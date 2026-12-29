package com.sunset.cms.author.content.taxonomy.service;

import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyNodeResponse;

import com.sunset.cms.author.content.taxonomy.dto.response.ContentTaxonomyMapResponse;

import com.sunset.cms.author.content.taxonomy.dto.request.ContentTaxonomyMapPutRequest;
import com.sunset.cms.author.content.taxonomy.dto.row.ContentTaxonomyMapRow;
import com.sunset.cms.author.content.taxonomy.mapper.ContentTaxonomyMapper;
import com.sunset.cms.author.content.taxonomy.mapper.TaxonomyMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * ContentTaxonomyService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
@Service
@RequiredArgsConstructor
public class ContentTaxonomyService {

    private final ContentTaxonomyMapper mapper;
    private final TaxonomyMapper taxonomyMapper;

    @Transactional(readOnly = true)
    public List<ContentTaxonomyMapResponse> listMappings(long contentId) {
        if (contentId <= 0) throw new BusinessException(ErrorCode.INVALID_INPUT, "contentId가 올바르지 않습니다.");
        return ContentTaxonomyMapResponse.fromList(mapper.selectMappingsByContentId(contentId));
    }

    /**
     * 콘텐츠의 taxonomy 매핑을 "전체 교체"한다.
     * - 콘텐츠는 삭제되지 않는다.
     * - 요청 taxonomyIds는 중복 제거 후 적용한다.
     */
    @Transactional
    public void replaceMappings(long contentId, ContentTaxonomyMapPutRequest req) {
        if (contentId <= 0) throw new BusinessException(ErrorCode.INVALID_INPUT, "contentId가 올바르지 않습니다.");
        List<Long> raw = req.taxonomyIds();
        if (raw.isEmpty()) {
            mapper.deleteMappingsByContentId(contentId);
            return;
        }

        Set<Long> uniq = new LinkedHashSet<>();
        for (Long id : raw) {
            if (id == null || id <= 0) throw new BusinessException(ErrorCode.INVALID_INPUT, "taxonomyIds에 올바르지 않은 값이 포함되어 있습니다.");
            uniq.add(id);
        }
        List<Long> ids = new ArrayList<>(uniq);

        // 존재 검증(리소스 미존재/타 그룹 등): id 단건 조회로 확인(수량이 크지 않은 UI 가정)
        for (Long tid : ids) {
            if (taxonomyMapper.selectNodeById(tid) == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "taxonomyId가 올바르지 않습니다: " + tid);
            }
        }

        mapper.deleteMappingsByContentId(contentId);
        if (!ids.isEmpty()) {
            mapper.insertMappings(contentId, ids);
        }
    }
}

