package com.sunset.cms.author.content.content.service;

import com.sunset.cms.common.dto.response.ContentRevisionResponse;

import com.sunset.cms.author.content.content.dto.response.ContentDiffResponse;

import com.sunset.cms.author.content.content.dto.request.ContentCreateRequest;
import com.sunset.cms.author.content.content.dto.request.ContentListRequest;
import com.sunset.cms.common.dto.response.ContentRevisionInternalResponse;
import com.sunset.cms.author.content.content.dto.request.ContentRevisionWriteRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionSnapshotUpdateRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionWorkflowUpdateRequest;
import com.sunset.cms.author.content.content.dto.request.ContentUpdateRequest;
import com.sunset.cms.author.content.content.mapper.ContentMapper;
import com.sunset.cms.author.content.type.mapper.ContentTypesMapper;
import com.sunset.cms.author.content.content.mapper.AuthorContentDeployEventMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.ContentSlug;
import com.sunset.cms.common.config.RedisCacheConfiguration;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.CachePut;
import org.springframework.context.annotation.Lazy;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import com.sunset.cms.author.content.content.service.support.ContentSlugCacheSupport;
import com.sunset.cms.author.content.content.service.support.ContentSupport;

@Service
@Slf4j
public class ContentService {

    private final ContentMapper contentMapper;
    private final ContentTypesMapper contentTypesMapper;
    private final AuthorContentDeployEventMapper contentDeployEventMapper;
    private final CacheManager cacheManager;
    private final ContentService self;
    private final ContentQueryService queryService;
    private final ContentSlugCacheSupport slugCacheSupport;
    private final ContentWorkflowService contentWorkflowService;
    private final SelfApprovalGuard selfApprovalGuard;
    private final ContentLockService contentLockService;

    /** {@code @Lazy}는 생성자 파라미터에 둬야 self-프록시 순환이 끊긴다(Lombok 필드만으로는 누락될 수 있음). */
    public ContentService(
            ContentMapper contentMapper,
            ContentTypesMapper contentTypesMapper,
            AuthorContentDeployEventMapper contentDeployEventMapper,
            CacheManager cacheManager,
            @Lazy ContentService self,
            ContentQueryService queryService,
            ContentSlugCacheSupport slugCacheSupport,
            ContentWorkflowService contentWorkflowService,
            SelfApprovalGuard selfApprovalGuard,
            ContentLockService contentLockService) {
        this.contentMapper = contentMapper;
        this.contentTypesMapper = contentTypesMapper;
        this.contentDeployEventMapper = contentDeployEventMapper;
        this.cacheManager = cacheManager;
        this.self = self;
        this.queryService = queryService;
        this.slugCacheSupport = slugCacheSupport;
        this.contentWorkflowService = contentWorkflowService;
        this.selfApprovalGuard = selfApprovalGuard;
        this.contentLockService = contentLockService;
    }

    @Transactional(readOnly = true)
    public boolean isSlugAvailable(String rawSlug, Long excludeContentId, Long siteNodeId) {
        // B안: 콘텐츠 slug는 단일 segment만 허용한다. 중복은 동일 부모 사이트 노드(site_node_id) 범위에서만 검사한다.
        String normalized = ContentSlug.normalize(rawSlug);
        if (normalized == null || !ContentSlug.isValidFormat(normalized) || ContentSlug.isReservedPath(normalized)) {
            return false;
        }
        return contentMapper.countBySlugAndSiteNodeExcludingId(normalized, siteNodeId, excludeContentId) == 0;
    }

    @Transactional
    @CachePut(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#result.id")
    public ContentResponse create(ContentCreateRequest request, String authorId) {
        // 생성 시점에도 slug 규칙/중복을 강제해 동일 부모 경로(site_node_id) 내 충돌을 사전 차단한다.
        String slug = slugCacheSupport.resolveAndValidateSlugForCreate(request.slug(), request.siteNodeId());
        ContentWorkflowService.assertExpiresAtInFuture(request.expiresAt());
        Long resolvedContentTypeId = resolveContentTypeIdForCreate(request);
        validateContentTypeForCreate(resolvedContentTypeId);
        Map<String, Object> createMetadata = applyTemplateRenderMeta(request.metadata(), resolvedContentTypeId, true);
        Long createdId;
        try {
            createdId = insertContentAndGetId(
                    request.title(),
                    slug,
                    createMetadata,
                    authorId,
                    request.siteNodeId(),
                    resolvedContentTypeId,
                    request.expiresAt()
            );
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_DUPLICATE, e);
        }
        if (createdId == null || createdId <= 0L) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "콘텐츠 생성 결과를 반환받지 못했습니다.");
        }
        // master 콘텐츠와 별도로 revision 스냅샷을 즉시 생성해 이력/결재 워크플로 기반을 만든다.
        Map<String, Object> initialRevisionMeta = slugCacheSupport.revisionMetadataWithContentType(createMetadata, resolvedContentTypeId);
        ContentRevisionInternalResponse initial = contentMapper.insertRevisionAndReturn(new ContentRevisionWriteRequest(
                createdId,
                request.title(),
                slug,
                initialRevisionMeta,
                resolvedContentTypeId,
                ContentSupport.WORKFLOW_DRAFT,
                1,
                null,
                authorId,
                request.expiresAt()
        ));
        contentMapper.setActiveRevisionId(createdId, initial.id());
        return self.findById(createdId);
    }

    /**
     * 기본 템플릿(tpl-*) 선택을 공개 렌더 유형(metadata.page.meta.contentType/layout)과 연결한다.
     * 템플릿을 새로 고른 경우(force)에는 렌더 유형을 템플릿 기준으로 맞추고,
     * 그 외에는 비어 있을 때만 채워 운영자의 수동 선택을 존중한다.
     */
    private Map<String, Object> applyTemplateRenderMeta(
            Map<String, Object> metadata, Long contentTypeId, boolean force) {
        Map<String, Object> out = metadata == null ? new HashMap<>() : new HashMap<>(metadata);
        if (contentTypeId == null) {
            return out;
        }
        String code = contentTypesMapper.selectCodeById(contentTypeId);
        String renderType = switch (code == null ? "" : code.trim().toLowerCase(java.util.Locale.ROOT)) {
            case "tpl-article" -> "ARTICLE";
            case "tpl-page" -> "PAGE";
            case "tpl-notice" -> "NOTICE";
            case "tpl-faq" -> "FAQ";
            case "tpl-guide" -> "GUIDE";
            default -> null;
        };
        if (renderType == null) {
            return out;
        }
        Map<String, Object> page = out.get("page") instanceof Map<?, ?> rawPage
                ? toStringKeyMap(rawPage) : new HashMap<>();
        Map<String, Object> meta = page.get("meta") instanceof Map<?, ?> rawMeta
                ? toStringKeyMap(rawMeta) : new HashMap<>();
        Object current = meta.get("contentType");
        boolean blank = !(current instanceof String text) || text.isBlank();
        if (force || blank) {
            meta.put("contentType", renderType);
        }
        Object layout = meta.get("layout");
        if (!(layout instanceof String layoutText)
                || !java.util.Set.of("narrow", "wide", "full").contains(layoutText.trim().toLowerCase(java.util.Locale.ROOT))) {
            meta.put("layout", "PAGE".equals(renderType) ? "wide" : "narrow");
        }
        page.put("meta", meta);
        out.put("page", page);
        return out;
    }

    /** metadata 하위 맵을 문자열 키 맵으로 복사한다(JSON 객체 키는 문자열이다). */
    private static Map<String, Object> toStringKeyMap(Map<?, ?> raw) {
        Map<String, Object> out = new HashMap<>();
        for (Map.Entry<?, ?> entry : raw.entrySet()) {
            if (entry.getKey() instanceof String key) {
                out.put(key, entry.getValue());
            }
        }
        return out;
    }

    private void validateContentTypeForCreate(Long contentTypeId) {
        if (contentTypeId == null) {
            return;
        }
        String status = contentTypesMapper.selectStatusById(contentTypeId);
        if (status == null) {
            throw new BusinessException(ErrorCode.CONTENT_TYPE_NOT_FOUND);
        }
        if (!"ACTIVE".equals(status)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "활성 상태의 콘텐츠 유형만 선택할 수 있습니다.");
        }
    }

    private static Long resolveContentTypeIdForCreate(ContentCreateRequest request) {
        if (request.contentTypeId() != null) {
            return request.contentTypeId();
        }
        if (request.metadata() == null) {
            return null;
        }
        Object raw = request.metadata().get(ContentSupport.METADATA_KEY_CONTENT_TYPE_ID);
        if (raw instanceof Number number) {
            return number.longValue();
        }
        return null;
    }

    private static Long resolveContentTypeIdForUpdate(
            ContentUpdateRequest request,
            ContentResponse existing,
            ContentRevisionInternalResponse active,
            Map<String, Object> nextMetadata) {
        if (request.contentTypeId() != null) {
            return request.contentTypeId();
        }
        if (existing.contentTypeId() != null) {
            return existing.contentTypeId();
        }
        if (active.contentTypeId() != null) {
            return active.contentTypeId();
        }
        Object raw = nextMetadata.get(ContentSupport.METADATA_KEY_CONTENT_TYPE_ID);
        if (raw instanceof Number number) {
            return number.longValue();
        }
        return null;
    }

    private Long insertContentAndGetId(
            String title,
            String slug,
            Map<String, Object> metadata,
            String authorId,
            Long siteNodeId,
            Long contentTypeId,
            LocalDateTime expiresAt) {
        Map<String, Object> idHolder = new HashMap<>();
        contentMapper.insert(title, slug, metadata, authorId, siteNodeId, contentTypeId, expiresAt, idHolder);
        Object idRaw = idHolder.get("id");
        if (idRaw instanceof Number number) {
            return number.longValue();
        }
        return null;
    }

    @Transactional(readOnly = true)
    public ContentResponse findById(Long id) {
        return queryService.findById(id);
    }

    @Transactional(readOnly = true)
    public ContentResponse findBySlug(String rawSlug) {
        return queryService.findBySlug(rawSlug);
    }

    @Transactional(readOnly = true)
    public ContentResponse findLiveBySlug(String rawSlug) {
        return queryService.findLiveBySlug(rawSlug);
    }

    @Transactional(readOnly = true)
    public ContentResponse findLiveById(Long id) {
        return queryService.findLiveById(id);
    }

    @Transactional(readOnly = true)
    public ContentResponse findActiveRevisionBySlug(String rawSlug) {
        return queryService.findActiveRevisionBySlug(rawSlug);
    }

    @Transactional(readOnly = true)
    public ContentResponse findActiveRevisionByContentId(Long id) {
        return queryService.findActiveRevisionByContentId(id);
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<ContentResponse> findAll(ContentListRequest req) {
        return queryService.findAll(req);
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<ContentResponse> findPendingApprovals(
            int page, int size, String q, String sortBy, String sortDir) {
        return queryService.findPendingApprovals(page, size, q, sortBy, sortDir);
    }

    @Transactional
    @CachePut(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public ContentResponse update(Long id, ContentUpdateRequest request, String actorUserId) {
        ContentResponse existing = self.findById(id);
        // 편집 잠금: 다른 사용자 보유 시 저장 충돌을 막고, 본인 잠금이면 토큰 일치를 요구한다.
        contentLockService.assertSaveAllowed(id, actorUserId, request.lockToken());
        ContentRevisionInternalResponse active = contentWorkflowService.ensureActiveRevision(existing, actorUserId);
        assertRevisionEditable(id, active, request);

        // 부분 수정 정책: null 필드는 기존 스냅샷 값을 유지한다.
        String nextTitle = request.title() != null ? request.title() : active.title();
        String nextSlug = request.slug() != null ? ContentSlug.normalize(request.slug()) : active.slug();
        Map<String, Object> nextMetadata;
        if (request.metadata() != null) {
            nextMetadata = new HashMap<>(request.metadata());
        } else if (active.metadata() != null) {
            nextMetadata = new HashMap<>(active.metadata());
        } else {
            nextMetadata = new HashMap<>();
        }
        Long nextContentTypeId = resolveContentTypeIdForUpdate(request, existing, active, nextMetadata);
        if (nextContentTypeId != null) {
            validateContentTypeForCreate(nextContentTypeId);
            nextMetadata.put(ContentSupport.METADATA_KEY_CONTENT_TYPE_ID, nextContentTypeId);
            boolean templateChanged = request.contentTypeId() != null
                    && !request.contentTypeId().equals(existing.contentTypeId());
            nextMetadata = applyTemplateRenderMeta(nextMetadata, nextContentTypeId, templateChanged);
        }

        Long effectiveSiteNodeId = request.siteNodeId() != null ? request.siteNodeId() : existing.siteNodeId();
        slugCacheSupport.validateSlugForSave(nextSlug, id, effectiveSiteNodeId);
        LocalDateTime nextExpiresAt = Boolean.TRUE.equals(request.clearExpiresAt())
                ? null
                : request.expiresAt() != null ? request.expiresAt() : active.expiresAt();
        if (request.expiresAt() != null && !Boolean.TRUE.equals(request.clearExpiresAt())) {
            ContentWorkflowService.assertExpiresAtInFuture(request.expiresAt());
        }
        contentMapper.updateRevisionSnapshot(new RevisionSnapshotUpdateRequest(
                active.id(), nextTitle, nextSlug, nextMetadata, nextContentTypeId, actorUserId, nextExpiresAt));
        // 발행 중 콘텐츠의 만료 설정·해제는 작업본만이 아니라 라이브 마스터에도 즉시 반영한다.
        // 공개 조회·worker 만료 처리는 마스터 expires_at을 보므로, 작업본만 바꾸면 효력이 없다.
        boolean expiryChangeRequested = request.expiresAt() != null
                || Boolean.TRUE.equals(request.clearExpiresAt());
        if (expiryChangeRequested && request.status() == null
                && ContentSupport.SERVICE_PUBLISHED.equals(existing.serviceStatus())) {
            contentMapper.updateMasterExpiresAt(id, nextExpiresAt);
            slugCacheSupport.evictPublishCacheBySlug(existing.slug());
        }
        contentMapper.updateMasterContentTypeId(id, nextContentTypeId);
        if (request.siteNodeId() != null) {
            contentMapper.updateMasterSiteNodeId(id, request.siteNodeId());
        }

        if (request.status() != null) {
            // 워크플로 전이는 단일 진입점에서 검증/로깅해 상태 불일치를 방지한다.
            contentWorkflowService.applyStatusRequest(id, active.id(), request.status(), request.scheduledPublishAt(), actorUserId);
        }

        ContentResponse updated = self.findById(id);
        if (updated != null
                && ContentSupport.SERVICE_PUBLISHED.equals(updated.serviceStatus())
                && request.status() == null) {
            Map<String, Object> idxPayload = new HashMap<>();
            idxPayload.put(ContentSupport.PAYLOAD_KEY_CONTENT_ID, id);
            contentDeployEventMapper.insert(ContentSupport.CONTENT_DEPLOY_SUBJECT_TYPE, id, ContentSupport.CONTENT_DEPLOY_EVENT_SEARCH_INDEX_UPSERT, idxPayload);
        }
        return updated;
    }

    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public ContentResponse publish(Long id, String actorUserId) {
        ContentResponse existing = self.findById(id);
        contentLockService.assertNotLockedByOther(id, actorUserId);
        ContentRevisionInternalResponse active = contentWorkflowService.ensureActiveRevision(existing, actorUserId);
        ContentSupport.assertSlugPresent(active.slug());
        // 작성자·수정자·상신자 본인의 직접 발행 우회를 막는다(상신 여부와 무관).
        contentWorkflowService.assertNotSelfPublish(id, active, actorUserId);
        ContentWorkflowService.assertExpiresAtInFuture(active.expiresAt());
        contentWorkflowService.mergeRevisionToMaster(id, active.id(), actorUserId, ContentSupport.SERVICE_PUBLISHED, ContentSupport.CONTENT_DEPLOY_EVENT_PUBLISHED);
        return self.findById(id);
    }

    /**
     * 승인 대기·예약·발행 결재 진행 중 리비전의 제자리 수정을 막는다.
     *
     * <p>상신·예약·결재 신청 시점 스냅샷이 승인·실행 대상이므로, 그 사이 본문을
     * 덮어쓰면 승인받지 않은 변경본이 발행된다. 상태 전이를 함께 보내는 요청
     * (승인 발행·반려·취소 등)은 전이 자체가 목적이라 허용하되, 자기 승인 가드가
     * 행위자를 별도로 검사한다.</p>
     */
    private void assertRevisionEditable(Long contentId, ContentRevisionInternalResponse active,
                                        ContentUpdateRequest request) {
        if (request.status() != null) {
            return;
        }
        String workflow = active.workflowStatus();
        if (ContentSupport.WORKFLOW_PENDING.equals(workflow)
                || ContentSupport.WORKFLOW_SCHEDULED.equals(workflow)) {
            throw new BusinessException(ErrorCode.CONTENT_WORKFLOW_TRANSITION_INVALID,
                    "승인 대기 또는 예약 발행 중인 작업본은 수정할 수 없습니다. "
                            + "먼저 반려하거나 예약을 취소한 뒤 수정하세요.");
        }
        if (contentMapper.countActiveDeployRequestsForRevision(contentId, active.id()) > 0) {
            throw new BusinessException(ErrorCode.CONTENT_WORKFLOW_TRANSITION_INVALID,
                    "발행 결재가 진행 중인 작업본은 수정할 수 없습니다. "
                            + "결재가 끝나거나 신청이 취소된 뒤 수정하세요.");
        }
    }

    @Transactional
    @CachePut(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public ContentResponse schedule(Long id, LocalDateTime scheduledPublishAt, String actorUserId) {
        ContentResponse existing = self.findById(id);
        contentLockService.assertNotLockedByOther(id, actorUserId);
        ContentRevisionInternalResponse active = contentWorkflowService.ensureActiveRevision(existing, actorUserId);
        contentWorkflowService.scheduleRevision(id, active.id(), scheduledPublishAt, actorUserId);
        return self.findById(id);
    }

    /** 예약 발행 취소. 작업본은 편집 가능 상태로 돌아간다. */
    @Transactional
    @CachePut(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public ContentResponse cancelSchedule(Long id, String actorUserId) {
        ContentResponse existing = self.findById(id);
        ContentRevisionInternalResponse active = contentMapper.selectActiveRevisionByContentId(id);
        if (active == null) {
            throw new BusinessException(ErrorCode.CONTENT_WORKFLOW_TRANSITION_INVALID, "예약 발행 상태가 아닙니다.");
        }
        contentWorkflowService.cancelSchedule(id, active.id(), existing.serviceStatus(), actorUserId);
        return self.findById(id);
    }

    @Transactional
    @CachePut(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public ContentResponse submitForApproval(Long id, String actorUserId) {
        ContentResponse existing = self.findById(id);
        contentLockService.assertNotLockedByOther(id, actorUserId);
        ContentRevisionInternalResponse active = contentWorkflowService.ensureActiveRevision(existing, actorUserId);
        contentWorkflowService.submitRevision(id, active.id(), actorUserId);
        return self.findById(id);
    }

    @Transactional
    @CachePut(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public ContentResponse rejectPending(Long id, String actorUserId, String comment) {
        ContentRevisionInternalResponse pending = contentMapper.selectLatestPendingRevision(id);
        if (pending == null) {
            throw new BusinessException(ErrorCode.CONTENT_APPROVAL_PENDING_NOT_FOUND);
        }
        contentWorkflowService.rejectRevision(id, pending.id(), actorUserId, comment);
        contentMapper.setActiveRevisionId(id, pending.id());
        return self.findById(id);
    }

    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public ContentResponse approvePending(Long id, String actorUserId) {
        ContentRevisionInternalResponse pending = contentMapper.selectLatestPendingRevision(id);
        if (pending == null) {
            throw new BusinessException(ErrorCode.CONTENT_APPROVAL_PENDING_NOT_FOUND);
        }
        ContentSupport.assertSlugPresent(pending.slug());
        // 직무 분리: 상신자 본인은 승인할 수 없다. 상신 이력이 없으면 콘텐츠 작성자를 요청자로 본다.
        String submitter = contentMapper.selectLatestSubmitActorByRevisionId(pending.id());
        if (submitter == null) {
            submitter = self.findById(id).authorId();
        }
        selfApprovalGuard.assertNotSelfApproval(submitter, actorUserId);
        ContentWorkflowService.assertExpiresAtInFuture(pending.expiresAt());
        contentWorkflowService.mergeRevisionToMaster(id, pending.id(), actorUserId, ContentSupport.SERVICE_PUBLISHED, ContentSupport.CONTENT_DEPLOY_EVENT_PUBLISHED);
        return self.findById(id);
    }

    @Transactional(readOnly = true)
    public ContentDiffResponse getDiff(Long id) {
        // Diff의 LIVE는 cms_content(마스터) 스냅샷이어야 하므로 리비전 coalesce(findById) 대신 마스터 전용 조회를 사용한다.
        ContentResponse live = ContentResponse.from(contentMapper.selectLiveById(id));
        ContentRevisionInternalResponse active = contentMapper.selectActiveRevisionByContentId(id);
        return new ContentDiffResponse(id, live, ContentRevisionResponse.from(active));
    }

    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfiguration.CACHE_CONTENT, key = "#id")
    public ContentResponse archive(Long id, String actorUserId) {
        ContentResponse existing = self.findById(id);
        contentLockService.assertNotLockedByOther(id, actorUserId);
        contentMapper.updateMasterServiceStatus(id, ContentSupport.SERVICE_ARCHIVED);
        ContentRevisionInternalResponse active = contentMapper.selectActiveRevisionByContentId(id);
        if (active != null && !ContentSupport.WORKFLOW_MERGED.equals(active.workflowStatus())) {
            contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(active.id(), ContentSupport.WORKFLOW_CANCELLED, null, actorUserId));
            contentMapper.insertApprovalLog(id, active.id(), "CANCEL", active.workflowStatus(), ContentSupport.WORKFLOW_CANCELLED, "ARCHIVE", actorUserId);
            contentMapper.setActiveRevisionId(id, null);
        }
        slugCacheSupport.evictPublishCacheBySlug(existing.slug());
        Map<String, Object> payload = new HashMap<>();
        payload.put(ContentSupport.PAYLOAD_KEY_CONTENT_ID, id);
        payload.put("slug", existing.slug());
        payload.put("status", ContentSupport.SERVICE_ARCHIVED);
        contentDeployEventMapper.insert(ContentSupport.CONTENT_DEPLOY_SUBJECT_TYPE, id, "CONTENT_ARCHIVED", payload);
        return self.findById(id);
    }

}
