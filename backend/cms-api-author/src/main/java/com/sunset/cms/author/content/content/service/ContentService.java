package com.sunset.cms.author.content.content.service;

import com.sunset.cms.author.content.content.dto.query.ContentListFilterParams;
import com.sunset.cms.author.content.content.dto.request.ContentCreateRequest;
import com.sunset.cms.author.content.content.dto.request.ContentListQueryRequest;
import com.sunset.cms.common.dto.row.ContentRevisionRow;
import com.sunset.cms.author.content.content.dto.request.ContentRevisionWriteRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionSnapshotUpdateRequest;
import com.sunset.cms.author.content.content.dto.request.RevisionWorkflowUpdateRequest;
import com.sunset.cms.author.content.content.dto.request.ContentUpdateRequest;
import com.sunset.cms.author.content.content.mapper.ContentMapper;
import com.sunset.cms.author.content.types.mapper.ContentTypesMapper;
import com.sunset.cms.author.content.content.mapper.AuthorContentDeployEventMapper;
import com.sunset.cms.common.dto.response.ContentResponse;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.common.util.ContentSlug;
import com.sunset.cms.infra.config.RedisCacheConfig;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.CachePut;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.context.annotation.Lazy;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Service
@Slf4j
/**
 * ContentService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class ContentService {

    private static final String SERVICE_PUBLISHED = "PUBLISHED";
    private static final String SERVICE_ARCHIVED = "ARCHIVED";
    private static final String CONTENT_DEPLOY_SUBJECT_TYPE = "CONTENT";
    private static final String PAYLOAD_KEY_CONTENT_ID = "contentId";
    /** metadata JSON 키(API·클라이언트 camelCase와 동일). */
    private static final String METADATA_KEY_CONTENT_TYPE_ID = "contentTypeId";
    private static final String CONTENT_DEPLOY_EVENT_PUBLISHED = "CONTENT_PUBLISHED";
    /** 검색 색인 upsert(이미 발행된 콘텐츠 본문 수정 등). 생성·미발행 단계에서는 큐에 넣지 않는다. */
    private static final String CONTENT_DEPLOY_EVENT_SEARCH_INDEX_UPSERT = "CONTENT_SEARCH_INDEX_UPSERT";

    private static final String WORKFLOW_DRAFT = "DRAFT";
    private static final String WORKFLOW_EDITING = "EDITING_IN_PROGRESS";
    private static final String WORKFLOW_PENDING = "PENDING_APPROVAL";
    private static final String WORKFLOW_REJECTED = "REJECTED";
    private static final String WORKFLOW_SCHEDULED = "SCHEDULED";
    private static final String WORKFLOW_CANCELLED = "CANCELLED";
    private static final String WORKFLOW_MERGED = "MERGED";
    private static final String WORKFLOW_SUPERSEDED = "SUPERSEDED";

    private static final int MAX_PAGE_SIZE = 250;

    private final ContentMapper contentMapper;
    private final ContentTypesMapper contentTypesMapper;
    private final AuthorContentDeployEventMapper contentDeployEventMapper;
    private final CacheManager cacheManager;
    private final ContentService self;

    /** {@code @Lazy}는 생성자 파라미터에 둬야 self-프록시 순환이 끊긴다(Lombok 필드만으로는 누락될 수 있음). */
    public ContentService(
            ContentMapper contentMapper,
            ContentTypesMapper contentTypesMapper,
            AuthorContentDeployEventMapper contentDeployEventMapper,
            CacheManager cacheManager,
            @Lazy ContentService self) {
        this.contentMapper = contentMapper;
        this.contentTypesMapper = contentTypesMapper;
        this.contentDeployEventMapper = contentDeployEventMapper;
        this.cacheManager = cacheManager;
        this.self = self;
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
    @CachePut(cacheNames = RedisCacheConfig.CACHE_CONTENT, key = "#result.id")
    public ContentResponse create(ContentCreateRequest request, String authorId) {
        // 생성 시점에도 slug 규칙/중복을 강제해 동일 부모 경로(site_node_id) 내 충돌을 사전 차단한다.
        String slug = resolveAndValidateSlugForCreate(request.slug(), request.siteNodeId());
        Long resolvedContentTypeId = resolveContentTypeIdForCreate(request);
        validateContentTypeForCreate(resolvedContentTypeId);
        Long createdId;
        try {
            createdId = insertContentAndGetId(
                    request.title(),
                    slug,
                    request.metadata(),
                    authorId,
                    request.siteNodeId(),
                    resolvedContentTypeId
            );
        } catch (DuplicateKeyException e) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_DUPLICATE, e);
        }
        if (createdId == null || createdId <= 0L) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "콘텐츠 생성 결과를 반환받지 못했습니다.");
        }
        // master 콘텐츠와 별도로 revision 스냅샷을 즉시 생성해 이력/결재 워크플로 기반을 만든다.
        Map<String, Object> initialRevisionMeta = revisionMetadataWithContentType(request.metadata(), resolvedContentTypeId);
        ContentRevisionRow initial = contentMapper.insertRevisionAndReturn(new ContentRevisionWriteRequest(
                createdId,
                request.title(),
                slug,
                initialRevisionMeta,
                resolvedContentTypeId,
                WORKFLOW_DRAFT,
                1,
                null,
                authorId
        ));
        contentMapper.setActiveRevisionId(createdId, initial.id());
        return self.findById(createdId);
    }

    private void validateContentTypeForCreate(Long contentTypeId) {
        if (contentTypeId == null) {
            return;
        }
        String status = contentTypesMapper.findStatusById(contentTypeId);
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
        Object raw = request.metadata().get(METADATA_KEY_CONTENT_TYPE_ID);
        if (raw instanceof Number number) {
            return number.longValue();
        }
        return null;
    }

    private static Long resolveContentTypeIdForUpdate(
            ContentUpdateRequest request,
            ContentResponse existing,
            ContentRevisionRow active,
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
        Object raw = nextMetadata.get(METADATA_KEY_CONTENT_TYPE_ID);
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
            Long contentTypeId) {
        Map<String, Object> idHolder = new HashMap<>();
        contentMapper.insert(title, slug, metadata, authorId, siteNodeId, contentTypeId, idHolder);
        Object idRaw = idHolder.get("id");
        if (idRaw instanceof Number number) {
            return number.longValue();
        }
        return null;
    }

    @Transactional(readOnly = true)
    @Cacheable(cacheNames = RedisCacheConfig.CACHE_CONTENT, key = "#id")
    public ContentResponse findById(Long id) {
        ContentResponse content = contentMapper.findById(id);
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
        ContentResponse content = contentMapper.findBySlug(slug);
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
        ContentResponse content = contentMapper.findLiveBySlug(slug);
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
        ContentResponse content = contentMapper.findLiveById(id);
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
        ContentResponse content = contentMapper.findActiveRevisionBySlug(slug);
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
        ContentResponse content = contentMapper.findActiveRevisionAsContentByContentId(id);
        if (content == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND);
        }
        return content;
    }

    @Transactional(readOnly = true)
    public SearchResult<ContentResponse> findAll(ContentListQueryRequest req) {
        int page = CommonUtil.normalizePage(req.page());
        int size = CommonUtil.normalizePageSize(req.size(), MAX_PAGE_SIZE, 20);
        ContentListFilterParams filter = new ContentListFilterParams(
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
        List<ContentResponse> items = contentMapper.findAll(
                page * size, size, filter, req.sortBy(), req.sortDir());
        long total = contentMapper.countAll(filter);
        if (items == null || items.isEmpty()) {
            return SearchResult.of(0L, page, size, List.of());
        }
        return SearchResult.of(total, page, size, items);
    }

    @Transactional(readOnly = true)
    public SearchResult<ContentResponse> findPendingApprovals(
            int page, int size, String q, String sortBy, String sortDir) {
        page = CommonUtil.normalizePage(page);
        size = CommonUtil.normalizePageSize(size, MAX_PAGE_SIZE, 20);
        String keyword = CommonUtil.blankToNull(q);
        List<ContentResponse> items = contentMapper.findPendingApprovals(
                page * size, size, keyword, CommonUtil.blankToNull(sortBy), CommonUtil.blankToNull(sortDir));
        long total = contentMapper.countPendingApprovals(keyword);
        // 검색 결과 전체 건수는 현재 페이지가 비어도 그대로 알려야 페이지네이션이 깨지지 않는다.
        return SearchResult.of(total, page, size, items != null ? items : List.of());
    }

    @Transactional
    @CachePut(cacheNames = RedisCacheConfig.CACHE_CONTENT, key = "#id")
    public ContentResponse update(Long id, ContentUpdateRequest request, String actorUserId) {
        ContentResponse existing = self.findById(id);
        ContentRevisionRow active = ensureActiveRevision(existing, actorUserId);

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
            nextMetadata.put(METADATA_KEY_CONTENT_TYPE_ID, nextContentTypeId);
        }

        Long effectiveSiteNodeId = request.siteNodeId() != null ? request.siteNodeId() : existing.siteNodeId();
        validateSlugForSave(nextSlug, id, effectiveSiteNodeId);
        contentMapper.updateRevisionSnapshot(new RevisionSnapshotUpdateRequest(
                active.id(), nextTitle, nextSlug, nextMetadata, nextContentTypeId, actorUserId));
        contentMapper.updateMasterContentTypeId(id, nextContentTypeId);
        if (request.siteNodeId() != null) {
            contentMapper.updateMasterSiteNodeId(id, request.siteNodeId());
        }

        if (request.status() != null) {
            // 워크플로 전이는 단일 진입점에서 검증/로깅해 상태 불일치를 방지한다.
            applyStatusRequest(id, active.id(), request.status(), actorUserId);
        }

        ContentResponse updated = self.findById(id);
        if (updated != null
                && SERVICE_PUBLISHED.equals(updated.serviceStatus())
                && request.status() == null) {
            Map<String, Object> idxPayload = new HashMap<>();
            idxPayload.put(PAYLOAD_KEY_CONTENT_ID, id);
            contentDeployEventMapper.insert(CONTENT_DEPLOY_SUBJECT_TYPE, id, CONTENT_DEPLOY_EVENT_SEARCH_INDEX_UPSERT, idxPayload);
        }
        return updated;
    }

    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfig.CACHE_CONTENT, key = "#id")
    public ContentResponse publish(Long id, String actorUserId) {
        ContentResponse existing = self.findById(id);
        ContentRevisionRow active = ensureActiveRevision(existing, actorUserId);
        assertSlugPresent(active.slug());
        mergeRevisionToMaster(id, active.id(), actorUserId, SERVICE_PUBLISHED, CONTENT_DEPLOY_EVENT_PUBLISHED);
        return self.findById(id);
    }

    @Transactional
    @CachePut(cacheNames = RedisCacheConfig.CACHE_CONTENT, key = "#id")
    public ContentResponse submitForApproval(Long id, String actorUserId) {
        ContentResponse existing = self.findById(id);
        ContentRevisionRow active = ensureActiveRevision(existing, actorUserId);
        submitRevision(id, active.id(), actorUserId);
        return self.findById(id);
    }

    @Transactional
    @CachePut(cacheNames = RedisCacheConfig.CACHE_CONTENT, key = "#id")
    public ContentResponse rejectPending(Long id, String actorUserId, String comment) {
        ContentRevisionRow pending = contentMapper.findLatestPendingRevision(id);
        if (pending == null) {
            throw new BusinessException(ErrorCode.CONTENT_APPROVAL_PENDING_NOT_FOUND);
        }
        rejectRevision(id, pending.id(), actorUserId, comment);
        contentMapper.setActiveRevisionId(id, pending.id());
        return self.findById(id);
    }

    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfig.CACHE_CONTENT, key = "#id")
    public ContentResponse approvePending(Long id, String actorUserId) {
        ContentRevisionRow pending = contentMapper.findLatestPendingRevision(id);
        if (pending == null) {
            throw new BusinessException(ErrorCode.CONTENT_APPROVAL_PENDING_NOT_FOUND);
        }
        assertSlugPresent(pending.slug());
        mergeRevisionToMaster(id, pending.id(), actorUserId, SERVICE_PUBLISHED, CONTENT_DEPLOY_EVENT_PUBLISHED);
        return self.findById(id);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> getDiff(Long id) {
        // Diff의 LIVE는 cms_content(마스터) 스냅샷이어야 하므로 리비전 coalesce(findById) 대신 마스터 전용 조회를 사용한다.
        ContentResponse live = contentMapper.findLiveById(id);
        ContentRevisionRow active = contentMapper.findActiveRevisionByContentId(id);
        Map<String, Object> response = new HashMap<>();
        response.put(PAYLOAD_KEY_CONTENT_ID, id);
        response.put("live", live);
        response.put("activeRevision", active);
        return response;
    }

    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfig.CACHE_CONTENT, key = "#id")
    public ContentResponse archive(Long id, String actorUserId) {
        ContentResponse existing = self.findById(id);
        contentMapper.updateMasterServiceStatus(id, SERVICE_ARCHIVED);
        ContentRevisionRow active = contentMapper.findActiveRevisionByContentId(id);
        if (active != null && !WORKFLOW_MERGED.equals(active.workflowStatus())) {
            contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(active.id(), WORKFLOW_CANCELLED, null, actorUserId));
            contentMapper.insertApprovalLog(id, active.id(), "CANCEL", active.workflowStatus(), WORKFLOW_CANCELLED, "ARCHIVE", actorUserId);
            contentMapper.setActiveRevisionId(id, null);
        }
        evictPublishCacheBySlug(existing.slug());
        Map<String, Object> payload = new HashMap<>();
        payload.put(PAYLOAD_KEY_CONTENT_ID, id);
        payload.put("slug", existing.slug());
        payload.put("status", SERVICE_ARCHIVED);
        contentDeployEventMapper.insert(CONTENT_DEPLOY_SUBJECT_TYPE, id, "CONTENT_ARCHIVED", payload);
        return self.findById(id);
    }

    @Transactional
    @CacheEvict(cacheNames = RedisCacheConfig.CACHE_CONTENT, key = "#id")
    public void delete(Long id) {
        ContentResponse content = self.findById(id);
        evictPublishCacheBySlug(content.slug());
        Map<String, Object> payload = new HashMap<>();
        payload.put(PAYLOAD_KEY_CONTENT_ID, id);
        payload.put("title", content.title());
        payload.put("slug", content.slug());
        contentDeployEventMapper.insert(CONTENT_DEPLOY_SUBJECT_TYPE, id, "CONTENT_DELETED", payload);
        contentMapper.delete(id);
    }

    private void applyStatusRequest(Long contentId, Long revisionId, String requestStatus, String actorUserId) {
        switch (requestStatus) {
            case WORKFLOW_DRAFT, WORKFLOW_EDITING -> {
                ContentRevisionRow cur = mustFindRevision(revisionId);
                if (requestStatus.equals(cur.workflowStatus())) {
                    break;
                }
                contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, requestStatus, null, actorUserId));
                contentMapper.insertApprovalLog(contentId, revisionId, "UPDATE_STATUS", cur.workflowStatus(), requestStatus, null, actorUserId);
            }
            case WORKFLOW_PENDING -> submitRevision(contentId, revisionId, actorUserId);
            case WORKFLOW_REJECTED -> rejectRevision(contentId, revisionId, actorUserId, "AUTHOR_REJECT");
            case WORKFLOW_CANCELLED -> cancelRevision(contentId, revisionId, actorUserId, "AUTHOR_CANCEL");
            case WORKFLOW_SCHEDULED -> {
                ContentRevisionRow cur = mustFindRevision(revisionId);
                contentMapper.updateRevisionWorkflow(
                        new RevisionWorkflowUpdateRequest(revisionId, WORKFLOW_SCHEDULED, LocalDateTime.now().plusMinutes(10), actorUserId));
                contentMapper.insertApprovalLog(contentId, revisionId, "SCHEDULE", cur.workflowStatus(), WORKFLOW_SCHEDULED, null, actorUserId);
            }
            case SERVICE_PUBLISHED -> {
                ContentRevisionRow cur = mustFindRevision(revisionId);
                assertSlugPresent(cur.slug());
                mergeRevisionToMaster(contentId, revisionId, actorUserId, SERVICE_PUBLISHED, CONTENT_DEPLOY_EVENT_PUBLISHED);
            }
            case SERVICE_ARCHIVED -> contentMapper.updateMasterServiceStatus(contentId, SERVICE_ARCHIVED);
            default -> throw new BusinessException(ErrorCode.INVALID_CONTENT_STATUS, "허용되지 않은 상태 요청입니다: " + requestStatus);
        }
    }

    private void submitRevision(Long contentId, Long revisionId, String actorUserId) {
        ContentRevisionRow pending = contentMapper.findLatestPendingRevision(contentId);
        if (pending != null && !pending.id().equals(revisionId)) {
            contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(pending.id(), WORKFLOW_SUPERSEDED, null, actorUserId));
            contentMapper.insertApprovalLog(contentId, pending.id(), "SUPERSEDE", pending.workflowStatus(), WORKFLOW_SUPERSEDED, "LATEST_SUBMIT_WINS", actorUserId);
        }
        ContentRevisionRow cur = mustFindRevision(revisionId);
        assertWorkflowTransitionAllowed(cur.workflowStatus(), WORKFLOW_PENDING);
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, WORKFLOW_PENDING, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "SUBMIT", cur.workflowStatus(), WORKFLOW_PENDING, null, actorUserId);
        contentMapper.setActiveRevisionId(contentId, revisionId);
    }

    private void rejectRevision(Long contentId, Long revisionId, String actorUserId, String comment) {
        ContentRevisionRow cur = mustFindRevision(revisionId);
        assertWorkflowTransitionAllowed(cur.workflowStatus(), WORKFLOW_REJECTED);
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, WORKFLOW_REJECTED, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "REJECT", cur.workflowStatus(), WORKFLOW_REJECTED, comment, actorUserId);
    }

    private void cancelRevision(Long contentId, Long revisionId, String actorUserId, String comment) {
        ContentRevisionRow cur = mustFindRevision(revisionId);
        assertWorkflowTransitionAllowed(cur.workflowStatus(), WORKFLOW_CANCELLED);
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, WORKFLOW_CANCELLED, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "CANCEL", cur.workflowStatus(), WORKFLOW_CANCELLED, comment, actorUserId);
    }

    private void mergeRevisionToMaster(
            Long contentId, Long revisionId, String actorUserId, String serviceStatus, String deployEventType) {
        ContentRevisionRow revision = mustFindRevision(revisionId);
        // 승인된 revision 스냅샷을 master로 머지(제목/슬러그/메타데이터 일괄 반영)
        contentMapper.updateMasterFromRevision(
                contentId,
                revision.title(),
                revision.slug(),
                revision.metadata(),
                revision.contentTypeId(),
                serviceStatus
        );
        contentMapper.updateRevisionWorkflow(new RevisionWorkflowUpdateRequest(revisionId, WORKFLOW_MERGED, null, actorUserId));
        contentMapper.insertApprovalLog(contentId, revisionId, "APPROVE", revision.workflowStatus(), WORKFLOW_MERGED, null, actorUserId);
        contentMapper.setActiveRevisionId(contentId, null);

        // publish/archived 이벤트를 발행 후처리 큐에 적재해 worker(검색/캐시 등)와 eventually consistent 보장
        Map<String, Object> payload = new HashMap<>();
        payload.put(PAYLOAD_KEY_CONTENT_ID, contentId);
        payload.put("title", revision.title());
        payload.put("slug", revision.slug());
        payload.put("status", serviceStatus);
        contentDeployEventMapper.insert(CONTENT_DEPLOY_SUBJECT_TYPE, contentId, deployEventType, payload);
        evictPublishCacheBySlug(revision.slug());
    }

    private ContentRevisionRow ensureActiveRevision(ContentResponse existing, String actorUserId) {
        ContentRevisionRow active = contentMapper.findActiveRevisionByContentId(existing.id());
        if (active != null) {
            return active;
        }
        String workflow = SERVICE_PUBLISHED.equals(existing.serviceStatus()) ? WORKFLOW_EDITING : WORKFLOW_DRAFT;
        Map<String, Object> branchMeta = revisionMetadataWithContentType(existing.metadata(), existing.contentTypeId());
        ContentRevisionRow created = contentMapper.insertRevisionAndReturn(new ContentRevisionWriteRequest(
                existing.id(),
                existing.title(),
                existing.slug(),
                branchMeta,
                existing.contentTypeId(),
                workflow,
                existing.version() != null ? existing.version() + 1 : 1,
                null,
                actorUserId
        ));
        contentMapper.setActiveRevisionId(existing.id(), created.id());
        return created;
    }

    private ContentRevisionRow mustFindRevision(Long revisionId) {
        ContentRevisionRow revision = contentMapper.findRevisionById(revisionId);
        if (revision == null) {
            throw new BusinessException(ErrorCode.CONTENT_REVISION_NOT_FOUND);
        }
        return revision;
    }

    private static void assertSlugPresent(String slug) {
        String s = slug != null ? slug.trim() : null;
        if (s == null || s.isEmpty()) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_REQUIRED);
        }
        String normalized = ContentSlug.normalize(s);
        if (normalized == null || !ContentSlug.isValidFormat(normalized) || ContentSlug.isReservedPath(normalized)) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_INVALID);
        }
    }

    private static void assertWorkflowTransitionAllowed(String from, String to) {
        // 도메인 워크플로 전이 규칙을 코드로 명시해 잘못된 상태 변경을 런타임에서 즉시 차단한다.
        boolean allowed = switch (to) {
            case WORKFLOW_PENDING -> WORKFLOW_DRAFT.equals(from)
                    || WORKFLOW_EDITING.equals(from)
                    || WORKFLOW_REJECTED.equals(from)
                    || WORKFLOW_CANCELLED.equals(from);
            case WORKFLOW_REJECTED, WORKFLOW_CANCELLED -> WORKFLOW_PENDING.equals(from);
            default -> true;
        };
        if (!allowed) {
            throw new BusinessException(
                    ErrorCode.INVALID_CONTENT_STATUS,
                    "허용되지 않은 워크플로 전이입니다: " + from + " -> " + to
            );
        }
    }

    private String resolveAndValidateSlugForCreate(String rawSlug, Long siteNodeId) {
        String normalized = ContentSlug.normalize(rawSlug);
        if (normalized == null) {
            return null;
        }
        validateSlugForSave(normalized, null, siteNodeId);
        return normalized;
    }

    private void validateSlugForSave(String normalized, Long excludeId, Long siteNodeId) {
        if (normalized == null) {
            return;
        }
        if (!ContentSlug.isValidFormat(normalized) || ContentSlug.isReservedPath(normalized)) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_INVALID);
        }
        if (contentMapper.countBySlugAndSiteNodeExcludingId(normalized, siteNodeId, excludeId) > 0) {
            throw new BusinessException(ErrorCode.CONTENT_SLUG_DUPLICATE);
        }
    }

    private void evictPublishCacheBySlug(String slug) {
        if (slug == null || slug.isBlank()) {
            return;
        }
        Cache cache = cacheManager.getCache(RedisCacheConfig.CACHE_CONTENT);
        if (cache != null) {
            cache.evict(slug);
        }
    }

    /**
     * 리비전 메타데이터 JSON에 {@code contentTypeId}를 넣어 API/클라이언트 호환을 유지한다.
     * 유형별 연결 수 집계는 {@code cms_content.content_type_id} 및
     * {@code cms_content_revision.content_type_id}(최신 리비전) 컬럼을 사용한다.
     */
    private static Map<String, Object> revisionMetadataWithContentType(
            Map<String, Object> baseMetadata,
            Long contentTypeId) {
        Map<String, Object> m = baseMetadata != null && !baseMetadata.isEmpty()
                ? new HashMap<>(baseMetadata)
                : new HashMap<>();
        if (contentTypeId != null) {
            m.put(METADATA_KEY_CONTENT_TYPE_ID, contentTypeId);
        }
        return m;
    }

}
