package com.sunset.cms.author.system.code.service;

import com.sunset.cms.author.system.code.dto.response.CommonCodeTreeResponse;

import com.sunset.cms.author.system.code.dto.response.CommonCodeGroupResponse;

import com.sunset.cms.author.system.code.dto.response.CommonCodeItemResponse;

import com.sunset.cms.author.system.code.dto.request.CommonCodeGroupCreateRequest;
import com.sunset.cms.author.system.code.dto.request.CommonCodeGroupPatchRequest;
import com.sunset.cms.author.system.code.dto.request.CommonCodeIdReorderRequest;
import com.sunset.cms.author.system.code.dto.request.CommonCodeItemCreateRequest;
import com.sunset.cms.author.system.code.dto.request.CommonCodeItemPatchRequest;
import com.sunset.cms.author.system.code.dto.request.CommonCodeGroupPatchInternalRequest;
import com.sunset.cms.author.system.code.dto.request.CommonCodeItemCreateInternalRequest;
import com.sunset.cms.author.system.code.dto.request.CommonCodeItemPatchInternalRequest;
import com.sunset.cms.author.system.code.dto.response.CommonCodeGroupInternalResponse;
import com.sunset.cms.author.system.code.dto.response.CommonCodeItemInternalResponse;
import com.sunset.cms.author.system.code.dto.response.CommonCodeTreeInternalResponse;
import com.sunset.cms.author.system.code.mapper.CommonCodeMapper;
import com.sunset.cms.author.system.rbac.security.PermBean;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import java.util.Objects;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class CommonCodeService {

    /** DB `ck_cms_common_code_group_key_format` 과 동일: 대문자 영문·언더스코어만, 1~49자 */
    private static final Pattern GROUP_KEY_PATTERN = Pattern.compile("^[A-Z_]{1,49}$");
    private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z_]{1,49}$");
    private static final int MIN_PAGE_SIZE = 1;
    private static final int MAX_PAGE_SIZE = 500;

    private final CommonCodeMapper mapper;
    private final PermBean perm;

    private static final String DIV_GENERAL = "GENERAL";
    private static final String DIV_CONTENT_TYPE = "CONTENT_TYPE";
    private static final String DIV_SYSTEM = "SYSTEM";

    private boolean includeSystemOnly() {
        return perm.isSuperAdmin();
    }

    @Transactional(readOnly = true)
    public SearchResultResponse<CommonCodeGroupResponse> searchGroups(Boolean enabled, String searchText, int page, int size) {
        int safeSize = Math.clamp(size, MIN_PAGE_SIZE, MAX_PAGE_SIZE);
        int safePage = Math.max(page, 0);
        String st = CommonUtil.blankToNull(searchText);
        long total = mapper.countGroups(enabled, st, includeSystemOnly());
        int offset = safePage * safeSize;
        List<CommonCodeGroupInternalResponse> items = mapper.selectGroupsPaged(enabled, st, includeSystemOnly(), offset, safeSize);
        return SearchResultResponse.of(total, safePage, safeSize, CommonCodeGroupResponse.fromList(items));
    }

    public CommonCodeGroupResponse getGroup(long id) {
        return CommonCodeGroupResponse.from(findGroupOrThrow(id, includeSystemOnly()));
    }

    @Transactional(readOnly = true)
    public CommonCodeGroupResponse getGroupByKey(String groupKey) {
        String key = normalizeGroupKey(groupKey);
        CommonCodeGroupInternalResponse row = mapper.selectGroupByKey(key, includeSystemOnly());
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return CommonCodeGroupResponse.from(row);
    }

    private CommonCodeGroupInternalResponse findGroupOrThrow(long id, boolean includeSystemOnly) {
        CommonCodeGroupInternalResponse row = mapper.selectGroupById(id, includeSystemOnly);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return row;
    }

    @Transactional
    public CommonCodeGroupResponse createGroup(CommonCodeGroupCreateRequest req) {
        String codeDivision = normalizeCodeDivision(req.codeDivision());
        boolean systemOnly = DIV_SYSTEM.equals(codeDivision);
        if (systemOnly && !perm.isSuperAdmin()) throw new BusinessException(ErrorCode.ACCESS_DENIED);
        String key = normalizeGroupKey(req.groupKey());
        if (mapper.countGroupByKey(key) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일 groupKey가 이미 존재합니다.");
        }
        String name = normalizeName(req.groupName(), "groupName");
        String description = normalizeName(req.description(), "description");
        int sortOrder = mapper.selectNextGroupSortOrder();
        boolean enabled = req.enabled() == null || req.enabled();
        mapper.insertGroup(key, name, description, codeDivision, systemOnly, enabled, sortOrder);
        CommonCodeGroupInternalResponse created = mapper.selectGroupByKey(key, true);
        if (created == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "생성 후 조회에 실패했습니다.");
        }
        return CommonCodeGroupResponse.from(created);
    }

    @Transactional
    public CommonCodeGroupResponse patchGroup(long id, CommonCodeGroupPatchRequest req) {
        CommonCodeGroupInternalResponse existing = findGroupOrThrow(id, includeSystemOnly());
        if (Boolean.TRUE.equals(existing.systemOnly()) && !perm.isSuperAdmin()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        boolean groupKeyTouched = req.groupKey() != null;
        String groupKey = groupKeyTouched ? normalizeGroupKey(req.groupKey()) : null;
        if (groupKeyTouched && groupKey != null && !groupKey.equals(existing.groupKey()) && mapper.countGroupByKey(groupKey) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "변경할 groupKey가 이미 존재합니다.");
        }
        boolean groupNameTouched = req.groupName() != null;
        String groupName = groupNameTouched ? normalizeName(req.groupName(), "groupName") : null;
        boolean descriptionTouched = req.description() != null;
        String description = CommonUtil.blankToNull(req.description());
        boolean codeDivisionTouched = req.codeDivision() != null;
        String codeDivision = codeDivisionTouched ? normalizeCodeDivision(req.codeDivision()) : null;
        if (codeDivisionTouched && DIV_SYSTEM.equals(codeDivision) && !perm.isSuperAdmin()) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
        }
        Integer sortOrder = req.sortOrder();
        if (sortOrder != null) {
            normalizeSortOrder(sortOrder); // validation only (method is identity)
        }
        int n = mapper.updateGroupPatch(new CommonCodeGroupPatchInternalRequest(
                id,
                groupKey,
                groupKeyTouched,
                groupName,
                groupNameTouched,
                description,
                descriptionTouched,
                codeDivision,
                codeDivisionTouched,
                req.enabled(),
                sortOrder
        ));
        if (n == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return CommonCodeGroupResponse.from(findGroupOrThrow(id, includeSystemOnly()));
    }

    @Transactional
    public void reorderGroups(CommonCodeIdReorderRequest req) {
        // 정렬 권한은 컨트롤러의 COMMON_CODE:UPDATE가 판정한다(위임 가능).
        // 시스템 전용(systemOnly) 행은 아래에서 최고 관리자에게만 노출·수정 허용한다.
        List<Long> orderedIds = req.orderedIds();
        validateOrderedIds(orderedIds);
        for (int i = 0; i < orderedIds.size(); i++) {
            long id = orderedIds.get(i);
            CommonCodeGroupInternalResponse g = mapper.selectGroupById(id, includeSystemOnly());
            if (g == null) {
                throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
            }
            if (Boolean.TRUE.equals(g.systemOnly()) && !perm.isSuperAdmin()) {
                throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
            }
            int n = mapper.updateGroupSortOrder(id, i);
            if (n == 0) {
                throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
            }
        }
    }

    @Transactional(readOnly = true)
    public List<CommonCodeItemResponse> listChildren(long groupId, Long parentId, Boolean enabled) {
        // 그룹 접근 통제(시스템 전용이면 일반 사용자에게 미노출)
        findGroupOrThrow(groupId, includeSystemOnly());
        return CommonCodeItemResponse.fromList(mapper.selectItemsByParent(groupId, parentId, enabled, includeSystemOnly()));
    }

    public CommonCodeItemResponse getItem(long id) {
        return CommonCodeItemResponse.from(findItemOrThrow(id, includeSystemOnly()));
    }

    private CommonCodeItemInternalResponse findItemOrThrow(long id, boolean includeSystemOnly) {
        CommonCodeItemInternalResponse row = mapper.selectItemById(id, includeSystemOnly);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return row;
    }

    @Transactional
    public CommonCodeItemResponse createItem(CommonCodeItemCreateRequest req) {
        boolean systemOnly = req.systemOnly() != null && req.systemOnly();
        if (systemOnly && !perm.isSuperAdmin()) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
        }
        CommonCodeGroupInternalResponse g = findGroupOrThrow(req.groupId(), includeSystemOnly());
        if (Boolean.TRUE.equals(g.systemOnly()) && !perm.isSuperAdmin()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        Long parentId = req.parentId();
        if (parentId != null) {
            CommonCodeItemInternalResponse parent = mapper.selectItemById(parentId, includeSystemOnly());
            if (parent == null || !parent.groupId().equals(req.groupId())) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "parentId가 올바르지 않습니다.");
            }
            if (Boolean.TRUE.equals(parent.systemOnly()) && !perm.isSuperAdmin()) {
                throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
            }
        }
        String code = normalizeCode(req.code());
        if (mapper.countItemsByGroupAndCode(req.groupId(), code) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일 그룹에 이미 존재하는 코드입니다.");
        }
        String name = normalizeName(req.name(), "name");
        String description = normalizeName(req.description(), "description");
        int sortOrder = mapper.selectNextItemSortOrder(req.groupId(), parentId);
        boolean enabled = req.enabled() == null || req.enabled();
        mapper.insertItem(new CommonCodeItemCreateInternalRequest(
                req.groupId(),
                parentId,
                code,
                name,
                description,
                CommonUtil.blankToNull(req.attr1()),
                CommonUtil.blankToNull(req.attr2()),
                CommonUtil.blankToNull(req.attr3()),
                CommonUtil.blankToNull(req.attr4()),
                CommonUtil.blankToNull(req.attr5()),
                CommonUtil.blankToNull(req.attr6()),
                CommonUtil.blankToNull(req.attr7()),
                systemOnly,
                enabled,
                sortOrder
        ));
        CommonCodeItemInternalResponse created = mapper.selectItemByGroupAndCode(req.groupId(), code, true);
        if (created == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "생성 후 조회에 실패했습니다.");
        }
        return CommonCodeItemResponse.from(created);
    }

    @Transactional
    public CommonCodeItemResponse patchItem(long id, CommonCodeItemPatchRequest req) {
        CommonCodeItemInternalResponse existing = findItemOrThrow(id, includeSystemOnly());
        if (Boolean.TRUE.equals(existing.systemOnly()) && !perm.isSuperAdmin()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if (req.systemOnly() != null && req.systemOnly() && !perm.isSuperAdmin()) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED);
        }

        Long groupId = req.groupId();
        boolean groupIdTouched = groupId != null;
        validateGroupIdPatchOrThrow(groupIdTouched, groupId, includeSystemOnly());

        ParentPatch parentPatch = resolveAndValidateParentPatch(id, req, includeSystemOnly());

        CodePatch codePatch = resolveAndValidateCodePatch(existing, groupIdTouched, groupId, req);

        boolean nameTouched = req.name() != null;
        String name = nameTouched ? normalizeName(req.name(), "name") : null;
        boolean descriptionTouched = req.description() != null;
        String description = CommonUtil.blankToNull(req.description());
        Integer sortOrder = req.sortOrder();
        if (sortOrder != null) {
            normalizeSortOrder(sortOrder); // validation only (method is identity)
        }

        int n = mapper.updateItemPatch(new CommonCodeItemPatchInternalRequest(
                id,
                groupId,
                groupIdTouched,
                parentPatch.parentId(),
                parentPatch.touched(),
                codePatch.code(),
                codePatch.touched(),
                name,
                nameTouched,
                description,
                descriptionTouched,
                CommonUtil.blankToNull(req.attr1()),
                req.attr1() != null,
                CommonUtil.blankToNull(req.attr2()),
                req.attr2() != null,
                CommonUtil.blankToNull(req.attr3()),
                req.attr3() != null,
                CommonUtil.blankToNull(req.attr4()),
                req.attr4() != null,
                CommonUtil.blankToNull(req.attr5()),
                req.attr5() != null,
                CommonUtil.blankToNull(req.attr6()),
                req.attr6() != null,
                CommonUtil.blankToNull(req.attr7()),
                req.attr7() != null,
                req.systemOnly(),
                req.enabled(),
                sortOrder
        ));
        if (n == 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return CommonCodeItemResponse.from(findItemOrThrow(id, includeSystemOnly()));
    }

    private record ParentPatch(Long parentId, boolean touched) {
    }

    private record CodePatch(String code, boolean touched) {
    }

    private void validateGroupIdPatchOrThrow(boolean groupIdTouched, Long groupId, boolean includeSystemOnly) {
        if (!groupIdTouched) {
            return;
        }
        long gid = Objects.requireNonNull(groupId);
        CommonCodeGroupInternalResponse g = findGroupOrThrow(gid, includeSystemOnly);
        if (Boolean.TRUE.equals(g.systemOnly()) && !perm.isSuperAdmin()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
    }

    private ParentPatch resolveAndValidateParentPatch(long selfId, CommonCodeItemPatchRequest req, boolean includeSystemOnly) {
        boolean clearParent = Boolean.TRUE.equals(req.clearParent());
        boolean parentIdTouched = clearParent || req.parentId() != null;
        Long parentId = null;
        if (parentIdTouched && !clearParent) {
            parentId = req.parentId();
        }
        if (!parentIdTouched) {
            return new ParentPatch(null, false);
        }
        validateParentCandidateOrThrow(selfId, parentId, includeSystemOnly);
        return new ParentPatch(parentId, true);
    }

    private void validateParentCandidateOrThrow(long selfId, Long parentId, boolean includeSystemOnly) {
        if (parentId == null) {
            return;
        }
        if (parentId.equals(selfId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "parentId는 자기 자신일 수 없습니다.");
        }
        CommonCodeItemInternalResponse parent = mapper.selectItemById(parentId, includeSystemOnly);
        if (parent == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "parentId가 올바르지 않습니다.");
        }
        if (mapper.countCycleByParentCandidate(selfId, parentId) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "순환 참조가 발생할 수 있어 parentId를 변경할 수 없습니다.");
        }
    }

    private CodePatch resolveAndValidateCodePatch(
            CommonCodeItemInternalResponse existing,
            boolean groupIdTouched,
            Long groupId,
            CommonCodeItemPatchRequest req
    ) {
        boolean codeTouched = req.code() != null;
        if (!codeTouched) {
            return new CodePatch(null, false);
        }
        String code = normalizeCode(req.code());
        if (code.equals(existing.code())) {
            return new CodePatch(code, true);
        }
        long gid = groupIdTouched ? Objects.requireNonNull(groupId) : Objects.requireNonNull(existing.groupId());
        if (mapper.countItemsByGroupAndCode(gid, code) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일 그룹에 이미 존재하는 코드입니다.");
        }
        return new CodePatch(code, true);
    }

    @Transactional
    public void reorderItems(long groupId, Long parentId, CommonCodeIdReorderRequest req) {
        findGroupOrThrow(groupId, includeSystemOnly());
        List<Long> orderedIds = req.orderedIds();
        validateOrderedIds(orderedIds);
        for (int i = 0; i < orderedIds.size(); i++) {
            long id = orderedIds.get(i);
            CommonCodeItemInternalResponse row = findItemOrThrow(id, includeSystemOnly());
            validateReorderItemOrThrow(row, groupId, parentId);
            int n = mapper.updateItemSortOrder(id, i);
            if (n == 0) {
                throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
            }
        }
    }

    private void validateReorderItemOrThrow(CommonCodeItemInternalResponse row, long groupId, Long parentId) {
        if (!row.groupId().equals(groupId)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "orderedIds에 다른 그룹의 코드가 포함되어 있습니다.");
        }
        if (!sameParentLevel(parentId, row.parentId())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "orderedIds에 다른 레벨(parentId)의 코드가 포함되어 있습니다.");
        }
        if (Boolean.TRUE.equals(row.systemOnly()) && !perm.isSuperAdmin()) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
    }

    private static boolean sameParentLevel(Long expectedParentId, Long actualParentId) {
        return expectedParentId == null ? actualParentId == null : expectedParentId.equals(actualParentId);
    }

    @Transactional(readOnly = true)
    public List<CommonCodeTreeResponse> tree(long groupId) {
        findGroupOrThrow(groupId, includeSystemOnly());
        return CommonCodeTreeResponse.fromList(mapper.selectTreeByGroup(groupId, includeSystemOnly()));
    }

    private static void validateOrderedIds(List<Long> orderedIds) {
        if (orderedIds == null || orderedIds.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "orderedIds는 비어 있을 수 없습니다.");
        }
        Set<Long> seen = new HashSet<>();
        for (Long id : orderedIds) {
            if (id == null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "orderedIds에 null이 포함되어 있습니다.");
            }
            if (!seen.add(id)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "orderedIds에 중복된 ID가 있습니다.");
            }
        }
    }

    private static String normalizeGroupKey(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "groupKey는 필수입니다.");
        }
        String key = raw.trim().toUpperCase(Locale.ROOT);
        if (!GROUP_KEY_PATTERN.matcher(key).matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "groupKey 형식이 올바르지 않습니다. (대문자 영문과 _ 만 허용, 1~49자)");
        }
        return key;
    }

    private static String normalizeCode(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "code는 필수입니다.");
        }
        String code = raw.trim().toUpperCase(Locale.ROOT);
        if (!CODE_PATTERN.matcher(code).matches()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "code 형식이 올바르지 않습니다. (대문자 영문과 _만 허용)");
        }
        return code;
    }

    private static String normalizeName(String raw, String fieldName) {
        if (raw == null || raw.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, fieldName + "은(는) 필수입니다.");
        }
        return raw.trim();
    }

    private static int normalizeSortOrder(Integer sortOrder) {
        if (sortOrder == null || sortOrder < 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "sortOrder는 0 이상이어야 합니다.");
        }
        return sortOrder;
    }

    private static String normalizeCodeDivision(String raw) {
        String v = CommonUtil.blankToNull(raw);
        if (v == null) return DIV_GENERAL;
        if (DIV_GENERAL.equals(v) || DIV_CONTENT_TYPE.equals(v) || DIV_SYSTEM.equals(v)) return v;
        throw new BusinessException(ErrorCode.INVALID_INPUT, "codeDivision 값이 올바르지 않습니다.");
    }

}

