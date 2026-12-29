package com.sunset.cms.author.content.type.service;

import com.sunset.cms.author.content.type.dto.request.ContentTypesBlockWriteRequest;
import com.sunset.cms.author.content.type.dto.request.ContentTypesCreateRequest;
import com.sunset.cms.author.content.type.dto.request.ContentTypesUpdateRequest;
import com.sunset.cms.author.content.type.dto.response.ContentTypesBlockResponse;
import com.sunset.cms.author.content.type.dto.response.ContentTypesDetailResponse;
import com.sunset.cms.author.content.type.dto.response.ContentTypesSummaryResponse;
import com.sunset.cms.author.content.type.dto.row.ContentTypesBlockRow;
import com.sunset.cms.author.content.type.dto.row.ContentTypesRow;
import com.sunset.cms.author.content.type.mapper.ContentTypesMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.security.UserPrincipal;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.security.core.Authentication;
import org.springframework.util.StringUtils;
import org.springframework.context.annotation.Lazy;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
/**
 * ContentTypesService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class ContentTypesService {

    private final ContentTypesMapper contentTypesMapper;
    /** {@code @Transactional} 자기 호출 시 AOP 적용을 위해 프록시(self)로 위임한다. */
    private final ContentTypesService self;

    public ContentTypesService(ContentTypesMapper contentTypesMapper, @Lazy ContentTypesService self) {
        this.contentTypesMapper = contentTypesMapper;
        this.self = self;
    }

    @Transactional(readOnly = true)
    public List<ContentTypesSummaryResponse> listSummaries(boolean activeOnly, String q, String status, String sort) {
        String safeQ = q != null ? q.trim() : null;
        if (safeQ != null && safeQ.isBlank()) {
            safeQ = null;
        }
        String safeStatus = status != null ? status.trim() : null;
        if (safeStatus != null && safeStatus.isBlank()) {
            safeStatus = null;
        }
        String safeSort = StringUtils.hasText(sort) ? sort.trim() : "updatedAt-desc";
        List<ContentTypesSummaryResponse> rows =
                ContentTypesSummaryResponse.fromList(contentTypesMapper.selectAllSummaries(activeOnly, safeQ, safeStatus, safeSort));
        return rows != null ? rows : List.of();
    }

    @Transactional(readOnly = true)
    public ContentTypesDetailResponse findById(Long id) {
        ContentTypesRow master = contentTypesMapper.selectMasterById(id);
        if (master == null) {
            throw new BusinessException(ErrorCode.CONTENT_TYPE_NOT_FOUND);
        }
        return toDetail(master, contentTypesMapper.selectBlocksByContentTypeId(id));
    }

    @Transactional
    public ContentTypesDetailResponse create(ContentTypesCreateRequest request, Authentication authentication) {
        return self.create(request, requireActorUserId(authentication));
    }

    @Transactional
    public ContentTypesDetailResponse create(ContentTypesCreateRequest request, String userId) {
        String provisionalCode = "ct_tmp_" + UUID.randomUUID().toString().replace("-", "");
        Map<String, Object> idHolder = new HashMap<>();
        try {
            contentTypesMapper.insertType(
                    provisionalCode,
                    request.name(),
                    request.description(),
                    request.status(),
                    userId,
                    idHolder);
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "콘텐츠 유형 코드 생성에 실패했습니다. 다시 시도해 주세요.", e);
        }
        Object idRaw = idHolder.get("id");
        if (!(idRaw instanceof Number number) || number.longValue() <= 0L) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "콘텐츠 유형 생성 ID를 확인할 수 없습니다.");
        }
        long newId = number.longValue();
        String finalCode = "ct_" + newId;
        try {
            contentTypesMapper.updateCode(newId, finalCode);
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "콘텐츠 유형 코드가 충돌했습니다. 다시 시도해 주세요.", e);
        }
        replaceBlocks(newId, request.blocks());
        return self.findById(newId);
    }

    @Transactional
    public ContentTypesDetailResponse update(
            Long id, ContentTypesUpdateRequest request, Authentication authentication) {
        return self.update(id, request, requireActorUserId(authentication));
    }

    @Transactional
    public ContentTypesDetailResponse update(Long id, ContentTypesUpdateRequest request, String userId) {
        ContentTypesRow existing = contentTypesMapper.selectMasterById(id);
        if (existing == null) {
            throw new BusinessException(ErrorCode.CONTENT_TYPE_NOT_FOUND);
        }
        contentTypesMapper.updateType(
                id,
                request.name(),
                request.description(),
                request.status(),
                userId);
        replaceBlocks(id, request.blocks());
        return self.findById(id);
    }

    /**
     * DELETE API: {@code DRAFT} 유형만 물리 삭제한다. 활성·비활성 전환은 편집(상태 변경)으로 처리한다.
     * <p>참조 중인 콘텐츠의 {@code content_type_id} 는 스키마 {@code ON DELETE SET NULL} 로 정리된다.</p>
     */
    @Transactional
    public void deleteDraftOnly(Long id, Authentication authentication) {
        requireActorUserId(authentication);
        self.deleteDraftOnly(id);
    }

    @Transactional
    public void deleteDraftOnly(Long id) {
        ContentTypesRow existing = contentTypesMapper.selectMasterById(id);
        if (existing == null) {
            throw new BusinessException(ErrorCode.CONTENT_TYPE_NOT_FOUND);
        }
        if (!"DRAFT".equals(existing.status())) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "초안 상태의 유형만 삭제할 수 있습니다. 활성 유형은 편집 화면에서 비활성으로 변경하세요.");
        }
        int removed = contentTypesMapper.deleteByIdIfDraft(id);
        if (removed == 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "삭제할 수 없습니다.");
        }
    }

    private static String requireActorUserId(Authentication authentication) {
        if (authentication == null
                || !authentication.isAuthenticated()
                || !(authentication.getPrincipal() instanceof UserPrincipal principal)) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "인증 정보를 확인할 수 없습니다.");
        }
        String userId = principal.userId();
        if (userId == null || userId.isBlank()) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED, "유효한 사용자 정보가 없습니다.");
        }
        return userId;
    }

    private void replaceBlocks(long contentTypeId, List<ContentTypesBlockWriteRequest> blocks) {
        contentTypesMapper.deleteBlocksByContentTypeId(contentTypeId);
        if (blocks == null || blocks.isEmpty()) {
            return;
        }
        contentTypesMapper.insertBlocks(contentTypeId, blocks);
    }

    private static ContentTypesDetailResponse toDetail(ContentTypesRow master, List<ContentTypesBlockRow> blockRows) {
        List<ContentTypesBlockRow> safe = blockRows != null ? blockRows : List.of();
        List<ContentTypesBlockResponse> blocks = safe.stream()
                .map(b -> new ContentTypesBlockResponse(
                        b.id(),
                        b.sortOrder(),
                        b.blockType(),
                        b.blockData() != null ? b.blockData() : Map.of()))
                .toList();
        return new ContentTypesDetailResponse(
                master.id(),
                master.code(),
                master.name(),
                master.description(),
                master.status(),
                master.createdAt(),
                master.updatedAt(),
                blocks);
    }
}
