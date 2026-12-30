package com.sunset.cms.author.content.taxonomy.service;

import com.sunset.cms.common.dto.response.ContentResponse;

import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomySearchResponse;

import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyContentResponse;

import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyGroupResponse;

import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyNodeResponse;

import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyNodeDeleteCheckResponse;

import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyTreeNodeResponse;

import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyNodeCodeAvailabilityResponse;

import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyGroupCreateRequest;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyGroupUpdateRequest;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyNodeCreateRequest;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyNodeMoveRequest;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyNodeUpdateRequest;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyGroupCreateInternalRequest;
import com.sunset.cms.author.content.taxonomy.dto.request.TaxonomyNodeCreateInternalRequest;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyGroupInternalResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyContentInternalResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyNodeCodeAvailabilityInternalResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyNodeDeleteCheckInternalResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyNodeInternalResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomySearchInternalResponse;
import com.sunset.cms.author.content.taxonomy.dto.response.TaxonomyTreeNodeInternalResponse;
import com.sunset.cms.author.content.taxonomy.mapper.TaxonomyMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sunset.cms.common.dto.response.SearchResultResponse;

@Service
@RequiredArgsConstructor
public class TaxonomyService {

    /** 그룹 코드: 기존 운영 호환을 위해 숫자 허용 */
    private static final Pattern TAXONOMY_GROUP_CODE_PATTERN = Pattern.compile("^[A-Z0-9_]{1,64}$");

    /** 분류 노드 코드: 대문자 영문 + _ 만 허용 */
    private static final Pattern TAXONOMY_NODE_CODE_PATTERN = Pattern.compile("^[A-Z_]{1,64}$");

    private final TaxonomyMapper mapper;

    @Transactional(readOnly = true)
    public List<TaxonomyGroupResponse> listGroups(Boolean enabled) {
        return TaxonomyGroupResponse.fromList(mapper.selectGroups(enabled));
    }

    @Transactional
    public TaxonomyGroupResponse createGroup(TaxonomyGroupCreateRequest req) {
        String code = normalizeGroupCode(req.code());
        if (mapper.countGroupByCode(code) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일 code가 이미 존재합니다.");
        }
        String name = normalizeName(req.name(), "name");
        String description = CommonUtil.blankToNull(req.description());
        boolean enabled = req.enabled() == null || req.enabled();
        int sortOrder = mapper.selectNextGroupSortOrder();
        Map<String, Object> idHolder = new HashMap<>();
        mapper.insertGroup(new TaxonomyGroupCreateInternalRequest(code, name, description, enabled, sortOrder), idHolder);
        Long id = toId(idHolder.get("id"));
        TaxonomyGroupInternalResponse created = id != null ? mapper.selectGroupById(id) : null;
        if (created == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "생성 후 조회에 실패했습니다.");
        }
        return TaxonomyGroupResponse.from(created);
    }

    @Transactional
    public TaxonomyGroupResponse updateGroup(long id, TaxonomyGroupUpdateRequest req) {
        TaxonomyGroupInternalResponse existing = requireGroup(id);
        String code = normalizeGroupCode(req.code());
        if (!code.equals(existing.code()) && mapper.countGroupByCode(code) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "변경할 code가 이미 존재합니다.");
        }
        String name = normalizeName(req.name(), "name");
        String description = CommonUtil.blankToNull(req.description());
        if (req.sortOrder() < 0) throw new BusinessException(ErrorCode.INVALID_INPUT, "sortOrder는 0 이상이어야 합니다.");
        int n = mapper.updateGroup(id, code, name, description, req.enabled(), req.sortOrder());
        if (n == 0) throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        return TaxonomyGroupResponse.from(requireGroup(id));
    }

    @Transactional
    public void deleteGroup(long id, boolean hard) {
        requireGroup(id);
        if (!hard) {
            mapper.updateGroupEnabled(id, false);
            return;
        }
        // hard delete 조건: 노드 0
        if (mapper.countNodesByGroup(id) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "그룹에 노드가 존재하여 물리 삭제할 수 없습니다.");
        }
        int n = mapper.deleteGroupHard(id);
        if (n == 0) throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
    }

    @Transactional(readOnly = true)
    public List<TaxonomyTreeNodeResponse> listRoot(long groupId, Boolean includeDisabled) {
        requireGroup(groupId);
        Boolean enabled = includeDisabled != null && includeDisabled ? null : Boolean.TRUE;
        return TaxonomyTreeNodeResponse.fromList(mapper.selectChildren(groupId, null, enabled));
    }

    @Transactional(readOnly = true)
    public List<TaxonomyTreeNodeResponse> listChildren(long groupId, long parentId, Boolean includeDisabled) {
        requireGroup(groupId);
        TaxonomyNodeInternalResponse parent = requireNode(parentId);
        if (!parent.groupId().equals(groupId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "parentId가 해당 groupId에 속하지 않습니다.");
        }
        Boolean enabled = includeDisabled != null && includeDisabled ? null : Boolean.TRUE;
        return TaxonomyTreeNodeResponse.fromList(mapper.selectChildren(groupId, parentId, enabled));
    }

    @Transactional
    public TaxonomyNodeResponse createNode(TaxonomyNodeCreateRequest req) {
        long groupId = requireId(req.groupId(), "groupId");
        requireGroup(groupId);
        String code = normalizeNodeCode(req.code());
        if (mapper.countNodeByGroupAndCode(groupId, code) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일 그룹에 이미 존재하는 code입니다.");
        }
        String name = normalizeName(req.name(), "name");
        String description = CommonUtil.blankToNull(req.description());
        Long parentId = req.parentId();
        if (parentId != null) {
            TaxonomyNodeInternalResponse parent = requireNode(parentId);
            if (!parent.groupId().equals(groupId)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "parentId가 올바르지 않습니다.");
            }
        }
        boolean enabled = req.enabled() == null || req.enabled();
        int sortOrder = mapper.selectNextNodeSortOrder(groupId, parentId);
        Map<String, Object> idHolder = new HashMap<>();
        mapper.insertNode(new TaxonomyNodeCreateInternalRequest(groupId, code, name, parentId, description, enabled, sortOrder), idHolder);
        Long createdId = toId(idHolder.get("id"));
        if (createdId == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "생성 결과 ID를 반환받지 못했습니다.");
        }
        TaxonomyNodeInternalResponse created = mapper.selectNodeById(createdId);
        if (created == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "생성 후 조회에 실패했습니다.");
        }
        // closure: self + ancestors of parent
        mapper.insertClosureSelf(groupId, createdId);
        if (parentId != null) {
            mapper.insertClosureFromParent(groupId, createdId, parentId);
        }
        return TaxonomyNodeResponse.from(requireNode(createdId));
    }

    @Transactional
    public TaxonomyNodeResponse updateNode(long id, TaxonomyNodeUpdateRequest req) {
        TaxonomyNodeInternalResponse existing = requireNode(id);
        String code = normalizeNodeCode(req.code());
        if (!code.equals(existing.code()) && mapper.countNodeByGroupAndCode(existing.groupId(), code) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일 그룹에 이미 존재하는 code입니다.");
        }
        if (req.sortOrder() < 0) throw new BusinessException(ErrorCode.INVALID_INPUT, "sortOrder는 0 이상이어야 합니다.");
        String name = normalizeName(req.name(), "name");
        String description = CommonUtil.blankToNull(req.description());
        int n = mapper.updateNode(id, code, name, description, req.enabled(), req.sortOrder());
        if (n == 0) throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        return TaxonomyNodeResponse.from(requireNode(id));
    }

    @Transactional
    public void moveNode(long groupId, TaxonomyNodeMoveRequest req) {
        requireGroup(groupId);
        Long newParentId = req.parentId();
        TaxonomyNodeInternalResponse node = validateMove(groupId, req, newParentId);
        Long oldParentId = node.parentId();
        int oldSortOrder = node.sortOrder() != null ? node.sortOrder() : 0;
        int sortOrder = requireNonNegativeSortOrder(req.sortOrder());

        applySortOrderShift(groupId, node.id(), oldParentId, oldSortOrder, newParentId, sortOrder);
        updateClosureAfterMove(groupId, node.id(), newParentId);
    }

    private TaxonomyNodeInternalResponse validateMove(long groupId, TaxonomyNodeMoveRequest req, Long newParentId) {
        TaxonomyNodeInternalResponse node = requireNode(requireId(req.id(), "id"));
        if (!node.groupId().equals(groupId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "id가 해당 groupId에 속하지 않습니다.");
        }
        if (newParentId == null) return node;

        TaxonomyNodeInternalResponse parent = requireNode(newParentId);
        if (!parent.groupId().equals(groupId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "parentId가 해당 groupId에 속하지 않습니다.");
        }
        // cycle: new parent cannot be in subtree
        if (mapper.countCycleRisk(groupId, node.id(), newParentId) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "순환 참조가 발생할 수 있어 이동할 수 없습니다.");
        }
        return node;
    }

    private int requireNonNegativeSortOrder(int sortOrder) {
        if (sortOrder < 0) throw new BusinessException(ErrorCode.INVALID_INPUT, "sortOrder는 0 이상이어야 합니다.");
        return sortOrder;
    }

    private void applySortOrderShift(
            long groupId,
            long nodeId,
            Long oldParentId,
            int oldSortOrder,
            Long newParentId,
            int newSortOrder
    ) {
        boolean sameParent = (oldParentId == null && newParentId == null) || (oldParentId != null && oldParentId.equals(newParentId));
        if (sameParent) {
            shiftWithinSameParent(groupId, oldParentId, oldSortOrder, newSortOrder);
            mapper.updateNodeMove(nodeId, newParentId, newSortOrder);
            return;
        }
        mapper.closeGapAfterMoveOut(groupId, oldParentId, oldSortOrder);
        mapper.makeRoomBeforeMoveIn(groupId, newParentId, newSortOrder);
        mapper.updateNodeMove(nodeId, newParentId, newSortOrder);
    }

    private void shiftWithinSameParent(long groupId, Long parentId, int oldSortOrder, int newSortOrder) {
        if (newSortOrder == oldSortOrder) return;
        if (newSortOrder > oldSortOrder) {
            mapper.shiftSortOrderSameParentDown(groupId, parentId, oldSortOrder, newSortOrder);
            return;
        }
        mapper.shiftSortOrderSameParentUp(groupId, parentId, newSortOrder, oldSortOrder);
    }

    private void updateClosureAfterMove(long groupId, long nodeId, Long newParentId) {
        mapper.deleteExternalAncestorLinksForSubtree(groupId, nodeId);
        if (newParentId != null) {
            mapper.insertClosureForMove(groupId, nodeId, newParentId);
        }
    }

    @Transactional
    public void deleteNode(long groupId, long id, boolean hard) {
        requireGroup(groupId);
        TaxonomyNodeInternalResponse node = requireNode(id);
        if (!node.groupId().equals(groupId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "id가 해당 groupId에 속하지 않습니다.");
        }
        if (!hard) {
            mapper.updateNodeEnabled(id, false);
            return;
        }
        if (mapper.countChildNodes(id) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "자식 노드가 있어 물리 삭제할 수 없습니다.");
        }
        if (mapper.countContentMappings(id) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "콘텐츠 매핑(휴지통 콘텐츠 포함)이 있어 물리 삭제할 수 없습니다. "
                            + "매핑을 해제하거나 휴지통 콘텐츠를 영구 삭제하세요.");
        }
        int n = mapper.deleteNodeHard(id);
        if (n == 0) throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
    }

    @Transactional(readOnly = true)
    public TaxonomyNodeDeleteCheckResponse checkNodeDelete(long groupId, long id) {
        requireGroup(groupId);
        TaxonomyNodeInternalResponse node = requireNode(id);
        if (!node.groupId().equals(groupId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "id가 해당 groupId에 속하지 않습니다.");
        }
        long childCount = mapper.countChildNodes(id);
        long mappingCount = mapper.countContentMappings(id);
        boolean canHardDelete = childCount == 0 && mappingCount == 0;
        return new TaxonomyNodeDeleteCheckResponse(id, groupId, childCount, mappingCount, canHardDelete);
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<TaxonomyContentResponse> listContentsByTaxonomy(long groupId, long taxonomyId, boolean includeDescendants, int page, int size) {
        requireGroup(groupId);
        TaxonomyNodeInternalResponse node = requireNode(taxonomyId);
        if (!node.groupId().equals(groupId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "taxonomyId가 해당 groupId에 속하지 않습니다.");
        }
        int safeSize = Math.clamp(size, 1, 200);
        int safePage = Math.max(page, 0);
        int offset = safePage * safeSize;
        long total = mapper.countContentsByTaxonomy(groupId, taxonomyId, includeDescendants);
        List<TaxonomyContentInternalResponse> items = mapper.selectContentsByTaxonomyPaged(groupId, taxonomyId, includeDescendants, offset, safeSize);
        return SearchResultResponse.of(total, safePage, safeSize, TaxonomyContentResponse.fromList(items));
    }

    @Transactional(readOnly = true)
    public TaxonomyNodeCodeAvailabilityResponse assessNodeCodeAvailability(long groupId, String rawCode, Long excludeNodeId) {
        requireGroup(groupId);
        if (rawCode == null || rawCode.isBlank()) {
            return new TaxonomyNodeCodeAvailabilityResponse(false, false, false);
        }
        String v = rawCode.trim().toUpperCase(Locale.ROOT);
        if (!TAXONOMY_NODE_CODE_PATTERN.matcher(v).matches()) {
            return new TaxonomyNodeCodeAvailabilityResponse(false, false, false);
        }
        long cnt = mapper.countNodesByGroupAndCodeExcluding(groupId, v, excludeNodeId);
        boolean duplicate = cnt > 0;
        return new TaxonomyNodeCodeAvailabilityResponse(true, duplicate, !duplicate);
    }

    @Transactional(readOnly = true)
    public List<TaxonomySearchResponse> search(long groupId, String q, Boolean includeDisabled) {
        requireGroup(groupId);
        String query = CommonUtil.blankToNull(q);
        Boolean enabled = includeDisabled != null && includeDisabled ? null : Boolean.TRUE;
        int limit = 50;
        return TaxonomySearchResponse.fromList(mapper.searchNodes(groupId, query, enabled, limit));
    }

    private static Long toId(Object raw) {
        if (raw instanceof Number n) return n.longValue();
        return null;
    }

    private TaxonomyGroupInternalResponse requireGroup(long id) {
        TaxonomyGroupInternalResponse row = mapper.selectGroupById(id);
        if (row == null) throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        return row;
    }

    private TaxonomyNodeInternalResponse requireNode(long id) {
        TaxonomyNodeInternalResponse row = mapper.selectNodeById(id);
        if (row == null) throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        return row;
    }

    private static long requireId(Long v, String field) {
        if (v == null || v <= 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, field + "가 올바르지 않습니다.");
        }
        return v;
    }

    private static String normalizeGroupCode(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "code는 필수입니다.");
        }
        String v = raw.trim().toUpperCase(Locale.ROOT);
        if (!TAXONOMY_GROUP_CODE_PATTERN.matcher(v).matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "code 형식이 올바르지 않습니다. (대문자/숫자/_만 허용, 1~64자)");
        }
        return v;
    }

    private static String normalizeNodeCode(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "code는 필수입니다.");
        }
        String v = raw.trim().toUpperCase(Locale.ROOT);
        if (!TAXONOMY_NODE_CODE_PATTERN.matcher(v).matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "code 형식이 올바르지 않습니다. (대문자 영문과 _만 허용, 1~64자)");
        }
        return v;
    }

    private static String normalizeName(String raw, String field) {
        if (raw == null || raw.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, field + "은(는) 필수입니다.");
        }
        return raw.trim();
    }
}

