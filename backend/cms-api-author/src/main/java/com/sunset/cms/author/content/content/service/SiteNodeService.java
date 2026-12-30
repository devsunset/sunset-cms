package com.sunset.cms.author.content.content.service;

import com.sunset.cms.author.content.content.dto.response.SiteNodeResponse;

import com.sunset.cms.author.content.content.dto.response.SiteNodeInternalResponse;
import com.sunset.cms.author.content.content.dto.response.SiteNodeDeleteCheckResponse;
import com.sunset.cms.author.content.content.dto.request.SiteNodeUpsertRequest;
import com.sunset.cms.author.content.content.dto.request.SiteNodeWriteRequest;
import com.sunset.cms.author.content.content.mapper.SiteNodeMapper;
import com.sunset.cms.author.system.rbac.security.PermBean;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.ContentSlug;
import com.sunset.cms.common.util.CommonUtil;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class SiteNodeService {

    private static final String DEFAULT_NODE_ROLE = "FOLDER";
    private static final String DEFAULT_BINDING_TYPE = "NONE";
    private static final String DEFAULT_STATUS = "ACTIVE";
    private static final String ROLE_FOLDER = "FOLDER";
    private static final String ROLE_LEAF_CMS = "LEAF_CMS";
    private static final String ROLE_LEAF_MODULE = "LEAF_MODULE";
    private static final String ROLE_REDIRECT = "REDIRECT";
    private static final String BINDING_NONE = "NONE";
    private static final String BINDING_CMS = "CMS_CONTENT";
    private static final String BINDING_SCREEN = "APP_SCREEN";
    private static final String BINDING_EXTERNAL = "EXTERNAL_URL";
    private static final String ROOT_PATH = "";
    private static final String REASON_ROOT = "기본 Home 노드는 삭제할 수 없습니다.";
    private static final String REASON_DESCENDANTS = "하위 노드가 있는 경로는 삭제할 수 없습니다.";
    private static final String REASON_LINKED = "연결된 콘텐츠가 있는 경로는 삭제할 수 없습니다.";

    private static final java.util.Set<String> KNOWN_ROLES =
            java.util.Set.of(ROLE_FOLDER, ROLE_LEAF_CMS, ROLE_LEAF_MODULE, ROLE_REDIRECT);
    private static final java.util.Set<String> KNOWN_BINDINGS =
            java.util.Set.of(BINDING_NONE, BINDING_CMS, BINDING_SCREEN, BINDING_EXTERNAL);
    /** publish 화면 레지스트리(cms-pages registry.ts)와 같은 키 집합. */
    private static final java.util.Set<String> KNOWN_SCREEN_KEYS = java.util.Set.of(
            "HOME_MAIN", "MENU1", "MENU2", "MENU3", "MENU4", "MENU5",
            "LANDING", "SECTION_HUB", "BOARD", "CARD_LIST", "GALLERY_LIST", "DEFAULT");
    private static final java.util.Set<String> KNOWN_STATUSES =
            java.util.Set.of("ACTIVE", "INACTIVE", "HIDDEN");

    private final SiteNodeMapper siteNodeMapper;
    private final PermBean permBean;

    @Transactional(readOnly = true)
    public List<SiteNodeResponse> findTree() {
        // 정렬된 평면 목록을 반환하고, 트리 렌더링은 프론트에서 parentId/path로 구성한다.
        return SiteNodeResponse.fromList(siteNodeMapper.selectAllOrdered());
    }

    @Transactional(readOnly = true)
    public SiteNodeResponse findById(Long id) {
        return SiteNodeResponse.from(requireById(id));
    }

    private SiteNodeInternalResponse requireById(Long id) {
        SiteNodeInternalResponse row = siteNodeMapper.selectById(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "사이트 노드를 찾을 수 없습니다.");
        }
        return row;
    }

    @Transactional
    public SiteNodeResponse create(SiteNodeUpsertRequest req) {
        // 생성 시 path는 parent.path + slugSegment로 결정되며, path 단위 유니크가 핵심 식별자 역할을 한다.
        Long parentId = req.parentId();
        if (parentId == null) {
            // 루트(홈)는 시드로 하나만 존재한다. 부모 없는 노드는 두 번째 루트/고아 메뉴가 된다.
            throw new BusinessException(ErrorCode.INVALID_INPUT, "부모 노드를 지정해야 합니다. 루트 노드는 새로 만들 수 없습니다.");
        }
        String slugSegment = normalizeSegment(req.slugSegment());
        SiteNodeInternalResponse parent = requireById(parentId);
        String path = buildPath(parent, slugSegment);
        ensurePathUnique(path, null);
        String nodeRole = defaulted(req.nodeRole(), DEFAULT_NODE_ROLE);
        String bindingType = defaulted(req.bindingType(), DEFAULT_BINDING_TYPE);
        String bindingRef = CommonUtil.blankToNull(req.bindingRef());
        assertLeafModuleManageAllowed(nodeRole, bindingType);
        // nodeRole과 bindingType/bindingRef 조합을 사전에 고정해 이후 라우팅/권한 분기 복잡도를 낮춘다.
        validateBinding(nodeRole, bindingType, bindingRef);
        String status = defaulted(req.status(), DEFAULT_STATUS);
        validateStatus(status);
        return SiteNodeResponse.from(siteNodeMapper.insertAndReturn(new SiteNodeWriteRequest(
                null,
                parentId,
                req.name().trim(),
                slugSegment,
                path,
                nodeRole,
                bindingType,
                bindingRef,
                req.bindingParams(),
                normalizeNameI18n(req.nameI18n()),
                status,
                req.sortOrder() != null ? req.sortOrder() : 0
        )));
    }

    @Transactional
    public SiteNodeResponse update(Long id, SiteNodeUpsertRequest req) {
        SiteNodeInternalResponse current = requireById(id);
        Long parentId = req.parentId();
        if (parentId != null && parentId.equals(id)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "자기 자신을 부모로 지정할 수 없습니다.");
        }
        SiteNodeInternalResponse parent = parentId != null ? requireById(parentId) : null;
        if (parent != null && !current.path().isEmpty()
                && (parent.path().equals(current.path()) || parent.path().startsWith(current.path() + "/"))) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "자기 하위 노드를 부모로 지정할 수 없습니다.");
        }
        if (isHomeRoot(current)) {
            // 홈 루트는 이동·숨김·바인딩 변경 금지(제목·binding_params·정렬만 수정 가능).
            if (parentId != null) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "홈 루트 노드는 이동할 수 없습니다.");
            }
            String nextStatus = defaulted(req.status(), current.status());
            if (!DEFAULT_STATUS.equals(nextStatus)) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "홈 루트 노드는 숨기거나 비활성화할 수 없습니다.");
            }
            String nextBindingType = defaulted(req.bindingType(), current.bindingType());
            String nextBindingRef = CommonUtil.blankToNull(req.bindingRef());
            if (!current.bindingType().equals(nextBindingType)
                    || (nextBindingRef != null && !nextBindingRef.equals(current.bindingRef()))) {
                throw new BusinessException(ErrorCode.INVALID_INPUT, "홈 루트 노드의 바인딩은 변경할 수 없습니다.");
            }
        } else if (parentId == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "부모 노드를 지정해야 합니다. 루트 노드는 새로 만들 수 없습니다.");
        }
        // 홈 루트(path='', slug 없음)는 템플릿 설정(binding_params) 수정을 위해
        // slug 없이 그대로 유지할 수 있다. 그 외 노드는 slug가 필수다.
        boolean homeRootKeep = isHomeRoot(current)
                && parentId == null
                && (req.slugSegment() == null || req.slugSegment().isBlank());
        String slugSegment = homeRootKeep ? current.slugSegment() : normalizeSegment(req.slugSegment());
        String path = homeRootKeep ? ROOT_PATH : buildPath(parent, slugSegment);
        ensurePathUnique(path, id);
        String oldPath = current.path();
        String nodeRole = defaulted(req.nodeRole(), current.nodeRole());
        String bindingType = defaulted(req.bindingType(), current.bindingType());
        String bindingRef = CommonUtil.blankToNull(req.bindingRef());
        if (homeRootKeep && bindingRef == null) {
            bindingRef = current.bindingRef();
        }
        assertLeafModuleManageAllowed(nodeRole, bindingType);
        validateBinding(nodeRole, bindingType, bindingRef);
        validateStatus(defaulted(req.status(), current.status()));
        SiteNodeInternalResponse updated = siteNodeMapper.updateAndReturn(new SiteNodeWriteRequest(
                id,
                parentId,
                req.name().trim(),
                slugSegment,
                path,
                nodeRole,
                bindingType,
                bindingRef,
                req.bindingParams(),
                // 언어별 이름을 보내지 않는 기존 클라이언트가 수정해도 기존 값이 지워지지 않게 유지한다.
                req.nameI18n() == null ? current.nameI18n() : normalizeNameI18n(req.nameI18n()),
                defaulted(req.status(), current.status()),
                req.sortOrder() != null ? req.sortOrder() : current.sortOrder()
        ));
        if (updated == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "사이트 노드 수정에 실패했습니다.");
        }
        if (!oldPath.equals(updated.path())) {
            // 경로 변경 시 하위 노드 경로 prefix를 일괄 갱신해 트리 정합성을 유지한다.
            siteNodeMapper.updatePathPrefix(oldPath, updated.path());
        }
        return SiteNodeResponse.from(updated);
    }

    @Transactional
    public void delete(Long id) {
        SiteNodeInternalResponse row = requireById(id);
        // 루트/하위노드 보유/연결콘텐츠 보유 여부를 선검증해 삭제 정책을 강제한다.
        SiteNodeDeleteCheckResponse check = buildDeleteCheck(row);
        if (!check.deletable()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, check.reason());
        }
        if (siteNodeMapper.softDeleteById(id) <= 0) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "사이트 노드 삭제에 실패했습니다.");
        }
        // 삭제된 메뉴의 CSS 테마 할당은 대상 없는 할당이 되므로 함께 지운다.
        siteNodeMapper.deleteCssThemeAssignmentByMenu(id);
    }

    @Transactional(readOnly = true)
    public SiteNodeDeleteCheckResponse checkDelete(Long id) {
        SiteNodeInternalResponse row = requireById(id);
        return buildDeleteCheck(row);
    }

    private SiteNodeDeleteCheckResponse buildDeleteCheck(SiteNodeInternalResponse row) {
        // descendants/linkedContents는 즉시 삭제 가능 여부와 사용자 안내 메시지 근거 데이터로 함께 반환한다.
        long descendantsCount = siteNodeMapper.countDescendantsByPathPrefix(row.path(), row.id());
        long linkedContentsCount = siteNodeMapper.countLinkedContentsByPathPrefix(row.path());
        if (ROOT_PATH.equals(row.path())) {
            return new SiteNodeDeleteCheckResponse(row.id(), row.name(), false, REASON_ROOT, descendantsCount, linkedContentsCount);
        }
        if (descendantsCount > 0) {
            return new SiteNodeDeleteCheckResponse(row.id(), row.name(), false, REASON_DESCENDANTS, descendantsCount, linkedContentsCount);
        }
        if (linkedContentsCount > 0) {
            return new SiteNodeDeleteCheckResponse(row.id(), row.name(), false, REASON_LINKED, descendantsCount, linkedContentsCount);
        }
        return new SiteNodeDeleteCheckResponse(row.id(), row.name(), true, null, descendantsCount, linkedContentsCount);
    }

    private static boolean isHomeRoot(SiteNodeInternalResponse row) {
        return row.parentId() == null && (row.path() == null || row.path().isBlank());
    }

    private String normalizeSegment(String raw) {
        // segment는 단일 path 조각만 허용하고 슬래시 포함/예약어/포맷 위반을 차단한다.
        String normalized = ContentSlug.normalize(raw);
        if (normalized == null || normalized.contains("/")) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "slugSegment는 단일 세그먼트여야 합니다.");
        }
        if (!ContentSlug.isValidFormat(normalized) || ContentSlug.isReservedPath(normalized)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 slugSegment입니다.");
        }
        return normalized;
    }

    private String buildPath(SiteNodeInternalResponse parent, String slugSegment) {
        if (parent == null || parent.path() == null || parent.path().isBlank()) {
            // 루트(path="") 하위는 선행 / 없는 단일 세그먼트가 시드·스키마 규약이다.
            return slugSegment;
        }
        return parent.path().replaceAll("^/+|/+$", "") + "/" + slugSegment;
    }

    private static void validateStatus(String status) {
        if (!KNOWN_STATUSES.contains(status)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 노드 상태입니다: " + status);
        }
    }

    private void ensurePathUnique(String path, Long excludeId) {
        // update 시 자기 자신은 제외(excludeId)하고 충돌 여부를 검사한다.
        if (siteNodeMapper.countByPathExcludingId(path, excludeId) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 사용 중인 경로입니다: " + path);
        }
    }

    private static String defaulted(String value, String fallback) {
        if (value == null || value.isBlank()) {
            return fallback;
        }
        return value;
    }

    private static void validateBinding(String nodeRole, String bindingType, String bindingRef) {
        if (!KNOWN_ROLES.contains(nodeRole)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 nodeRole입니다: " + nodeRole);
        }
        if (!KNOWN_BINDINGS.contains(bindingType)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 bindingType입니다: " + bindingType);
        }
        // 외부 링크는 정책상 비활성화: 내부 바인딩(CMS/APP_SCREEN)만 허용한다.
        if (ROLE_REDIRECT.equals(nodeRole) || BINDING_EXTERNAL.equals(bindingType)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "외부링크 유형은 더 이상 지원하지 않습니다.");
        }
        // FOLDER 섹션은 미연결(NONE: 공개 화면이 섹션 목록으로 렌더)이거나
        // 목록·섹션 템플릿(APP_SCREEN: SECTION_HUB/BOARD 등)을 붙일 수 있다.
        if (ROLE_FOLDER.equals(nodeRole)
                && !BINDING_NONE.equals(bindingType)
                && !BINDING_SCREEN.equals(bindingType)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "FOLDER 노드는 bindingType이 NONE 또는 APP_SCREEN이어야 합니다.");
        }
        if (ROLE_LEAF_CMS.equals(nodeRole) && !BINDING_CMS.equals(bindingType)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "LEAF_CMS 노드는 bindingType=CMS_CONTENT 이어야 합니다.");
        }
        if (ROLE_LEAF_MODULE.equals(nodeRole) && !BINDING_SCREEN.equals(bindingType)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "LEAF_MODULE 노드는 bindingType=APP_SCREEN 이어야 합니다.");
        }
        if (BINDING_NONE.equals(bindingType) && bindingRef != null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "bindingType=NONE이면 bindingRef는 비워야 합니다.");
        }
        if (!BINDING_NONE.equals(bindingType) && (bindingRef == null || bindingRef.isBlank())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "bindingType이 NONE이 아니면 bindingRef는 필수입니다.");
        }
        if (BINDING_SCREEN.equals(bindingType) && !KNOWN_SCREEN_KEYS.contains(bindingRef.trim())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "등록되지 않은 화면 키입니다: " + bindingRef);
        }
    }

    private void assertLeafModuleManageAllowed(String nodeRole, String bindingType) {
        // 화면 템플릿 바인딩(LEAF_MODULE, FOLDER+APP_SCREEN)은 운영 영향도가 높아 SUPER_ADMIN으로 제한한다.
        boolean screenBinding = ROLE_LEAF_MODULE.equals(nodeRole)
                || (ROLE_FOLDER.equals(nodeRole) && BINDING_SCREEN.equals(bindingType));
        if (screenBinding && !permBean.isSuperAdmin()) {
            throw new BusinessException(ErrorCode.ACCESS_DENIED, "개발 콘텐츠 노드는 최고 관리자만 등록/수정할 수 있습니다.");
        }
    }

    /** 언어별 메뉴 이름은 {"en": "About"} 형태만 남긴다. 비면 null(기본 이름 사용). */
    static java.util.Map<String, Object> normalizeNameI18n(java.util.Map<String, Object> nameI18n) {
        if (nameI18n == null || nameI18n.isEmpty()) {
            return null;
        }
        java.util.Map<String, Object> out = new java.util.LinkedHashMap<>();
        nameI18n.forEach((locale, name) -> {
            if (locale != null
                    && locale.matches("[a-z]{2}(-[A-Z]{2})?")
                    && name instanceof String text
                    && !text.isBlank()) {
                out.put(locale, text.trim());
            }
        });
        return out.isEmpty() ? null : out;
    }
}
