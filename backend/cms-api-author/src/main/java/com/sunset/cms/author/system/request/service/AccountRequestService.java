package com.sunset.cms.author.system.request.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.sunset.cms.author.system.request.dto.request.AccountRequestInsertInternalRequest;
import com.sunset.cms.author.system.request.dto.request.AccountRequestListFilterInternalRequest;
import com.sunset.cms.author.system.request.dto.request.AccountRequestListInternalRequest;
import com.sunset.cms.author.system.request.dto.request.AccountRequestApproveRequest;
import com.sunset.cms.author.system.request.dto.request.AccountRequestRejectRequest;
import com.sunset.cms.author.system.request.dto.request.PublicAccountRequestCreateRequest;
import com.sunset.cms.author.system.request.dto.response.AccountRequestDetailResponse;
import com.sunset.cms.author.system.request.dto.response.AccountRequestListItemResponse;
import com.sunset.cms.author.system.request.dto.response.PublicAccountRequestCreateResponse;
import com.sunset.cms.author.system.request.dto.response.PublicTenantGroupOptionResponse;
import com.sunset.cms.author.system.request.mapper.AccountRequestMapper;
import com.sunset.cms.author.inbox.notification.dto.request.NotificationSendRequest;
import com.sunset.cms.author.inbox.notification.service.support.NotificationFacade;
import com.sunset.cms.author.system.user.dto.request.AdminUserCreateRequest;
import com.sunset.cms.author.system.user.dto.response.AdminDepartmentOptionResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserDetailResponse;
import com.sunset.cms.author.system.user.dto.response.AdminUserRoleOptionResponse;
import com.sunset.cms.author.system.user.mapper.CmsUserAdminMapper;
import com.sunset.cms.author.system.user.service.AdminUserService;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.approval.SelfApprovalGuard;
import com.sunset.cms.infra.security.UserPrincipal;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Slf4j
public class AccountRequestService {

    private static final String ROLE_SUPER_ADMIN = "SUPER_ADMIN";
    private static final String STATUS_PENDING = "PENDING";
    private static final String ACCOUNT_STATUS_ACTIVE = "ACTIVE";
    private static final String JSON_KEY_GROUP_IDS = "groupIds";
    private static final String JSON_KEY_DEFAULT_GROUP_ID = "defaultGroupId";

    private static final OffsetDateTime DEFAULT_VALID_UNTIL = OffsetDateTime.of(9999, 12, 31, 0, 0, 0, 0,
            ZoneOffset.UTC);

    private static final int MAX_LIST_PAGE_SIZE = 100;

    private static boolean containsDisallowedControlChars(String s) {
        return s.chars().anyMatch(ch -> ch < 32 && ch != '\n' && ch != '\r' && ch != '\t');
    }

    private final AccountRequestMapper accountRequestMapper;
    private final CmsUserAdminMapper cmsUserAdminMapper;
    private final AdminUserService adminUserService;
    private final NotificationFacade notificationFacade;
    private final ObjectMapper objectMapper;
    private final SelfApprovalGuard selfApprovalGuard;

    /** 공개 계정 신청 폼: 최고 관리자 역할 제외 */
    public List<AdminUserRoleOptionResponse> listPublicRequestRoleOptions() {
        return adminUserService.listRoleOptions().stream()
                .filter(r -> r.name() == null || !ROLE_SUPER_ADMIN.equals(r.name()))
                .toList();
    }

    public List<AdminDepartmentOptionResponse> listPublicRequestDepartmentOptions() {
        return adminUserService.listDepartmentOptions();
    }

    /** 관리자 계정 신청 화면 메타: 승인 시 역할·부서 드롭다운(필터 없음) */
    public List<AdminUserRoleOptionResponse> listAccountRequestMetaRoles() {
        return adminUserService.listRoleOptions();
    }

    public List<AdminDepartmentOptionResponse> listAccountRequestMetaDepartments() {
        return adminUserService.listDepartmentOptions();
    }

    public List<PublicTenantGroupOptionResponse> listPublicTenantGroupOptions() {
        List<PublicTenantGroupOptionResponse> rows = PublicTenantGroupOptionResponse.fromList(accountRequestMapper.selectEnabledTenantGroupItems());
        return rows != null ? rows : List.of();
    }

    @Transactional
    public PublicAccountRequestCreateResponse submit(PublicAccountRequestCreateRequest req) {
        String requestedUserid = requireNonBlankRequestedUserid(req.requestedUserid());
        String emailNorm = requireEmailNorm(req.email());
        String emailLower = emailNorm.toLowerCase(Locale.ROOT);
        assertNoDuplicateSubmit(requestedUserid, emailNorm, emailLower);

        String roleId = requireNonBlankRoleId(req.roleId());
        assertPublicRequestRoleAllowed(roleId);

        Long departmentId = normalizeDepartmentOrThrow(req.departmentId());
        OffsetDateTime validFrom = req.validFrom() != null ? req.validFrom() : OffsetDateTime.now();
        OffsetDateTime validUntil = req.validUntil() != null ? req.validUntil() : DEFAULT_VALID_UNTIL;
        assertValidWindow(validFrom, validUntil);

        adminUserService.validateTenantGroupSelection(req.groupIds(), req.defaultGroupId());

        AccountRequestInsertInternalRequest p = buildInsertParams(req, requestedUserid, emailNorm, roleId, departmentId,
                validFrom, validUntil);

        Long requestId;
        try {
            requestId = accountRequestMapper.insertAndReturnId(p);
        } catch (DuplicateKeyException e) {
            // 동시 신청 경합: 사전 중복 검사를 통과해도 PENDING 유일 인덱스가 최종 방어선이다.
            throw new BusinessException(ErrorCode.INVALID_INPUT,
                    "동일한 사용자 ID 또는 이메일로 진행 중인 신청이 있습니다.", e);
        }
        if (requestId == null) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "계정 신청 저장에 실패했습니다.");
        }

        notifySubmitSuccess(requestedUserid, emailNorm, p, requestId);
        return new PublicAccountRequestCreateResponse(requestId);
    }

    private static String requireNonBlankRequestedUserid(String raw) {
        String requestedUserid = raw.trim();
        if (requestedUserid.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "는 비울 수 없습니다.");
        }
        return requestedUserid;
    }

    private static String requireEmailNorm(String email) {
        String emailNorm = CommonUtil.blankToNull(email);
        if (emailNorm == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이메일은 필수입니다.");
        }
        return emailNorm;
    }

    private void assertNoDuplicateSubmit(String requestedUserid, String emailNorm, String emailLower) {
        if (cmsUserAdminMapper.countByUserId(requestedUserid) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 등록된 사용자ID입니다.");
        }
        if (cmsUserAdminMapper.countByEmail(emailNorm) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "이미 등록된 이메일입니다.");
        }
        if (accountRequestMapper.countPendingByRequestedUserid(requestedUserid) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일한 사용자 ID로 진행 중인 신청이 있습니다.");
        }
        if (accountRequestMapper.countPendingByEmailLower(emailLower) > 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "동일한 이메일로 진행 중인 신청이 있습니다.");
        }
    }

    private static String requireNonBlankRoleId(String raw) {
        String roleId = raw != null ? raw.trim() : "";
        if (roleId.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "역할을 선택하세요.");
        }
        return roleId;
    }

    private void assertPublicRequestRoleAllowed(String roleId) {
        String roleName = cmsUserAdminMapper.selectRoleNameById(roleId);
        if (roleName == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 역할입니다.");
        }
        if (ROLE_SUPER_ADMIN.equals(roleName)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "최고 관리자 역할은 계정 신청으로 선택할 수 없습니다.");
        }
    }

    private Long normalizeDepartmentOrThrow(Long departmentId) {
        if (departmentId != null && departmentId > 0
                && cmsUserAdminMapper.countEnabledDepartmentById(departmentId) == 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "활성화된 부서만 지정할 수 있습니다.");
        }
        if (departmentId != null && departmentId <= 0) {
            return null;
        }
        return departmentId;
    }

    private static void assertValidWindow(OffsetDateTime validFrom, OffsetDateTime validUntil) {
        if (validFrom.isAfter(validUntil)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "계정 유효 시작 시각이 종료 시각보다 늦을 수 없습니다.");
        }
    }

    private AccountRequestInsertInternalRequest buildInsertParams(
            PublicAccountRequestCreateRequest req,
            String requestedUserid,
            String emailNorm,
            String roleId,
            Long departmentId,
            OffsetDateTime validFrom,
            OffsetDateTime validUntil) {
        String reasonRaw = CommonUtil.blankToNull(req.reason());
        if (reasonRaw != null && containsDisallowedControlChars(reasonRaw)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "신청 사유에 사용할 수 없는 문자가 포함되어 있습니다.");
        }
        return new AccountRequestInsertInternalRequest(
                null,
                STATUS_PENDING,
                requestedUserid,
                CommonUtil.blankToNull(req.username()),
                emailNorm,
                CommonUtil.blankToNull(req.phone()),
                reasonRaw,
                roleId,
                departmentId,
                validFrom,
                validUntil,
                toMembershipJson(req.groupIds(), req.defaultGroupId()));
    }

    private void notifySubmitSuccess(String requestedUserid, String emailNorm, AccountRequestInsertInternalRequest p, long requestId) {
        List<String> receivers = accountRequestMapper.selectAccountRequestNotifierUserIds();
        if (receivers.isEmpty()) {
            log.warn("account request submitted but no notifier users (SUPER_ADMIN or USER_ADMIN READ): requestId={}",
                    requestId);
            return;
        }
        Map<String, String> tpl = new HashMap<>();
        tpl.put("requestedUserid", requestedUserid);
        tpl.put("username", p.username() != null ? p.username() : "-");
        tpl.put("email", emailNorm);
        tpl.put("reason", p.reason() != null ? p.reason() : "-");
        tpl.put("requestId", String.valueOf(requestId));
        NotificationSendRequest ns = new NotificationSendRequest(
                "ACCOUNT_REQUEST_SUBMITTED",
                "ACCOUNT_REQUEST_SUBMITTED",
                tpl,
                "ACCOUNT_REQUEST_DETAIL",
                Map.of("id", requestId),
                receivers,
                null,
                null,
                null);
        notificationFacade.sendInApp(ns);
    }

    private String toMembershipJson(List<Long> groupIds, Long defaultGroupId) {
        try {
            Map<String, Object> m = new HashMap<>();
            m.put(JSON_KEY_GROUP_IDS, groupIds != null ? groupIds : List.of());
            m.put(JSON_KEY_DEFAULT_GROUP_ID, defaultGroupId);
            return objectMapper.writeValueAsString(m);
        } catch (JsonProcessingException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "그룹 정보를 저장할 수 없습니다.", e);
        }
    }

    private GroupMembership readMembership(String json) {
        if (json == null || json.isBlank()) {
            return new GroupMembership(List.of(), null);
        }
        try {
            JsonNode n = objectMapper.readTree(json);
            List<Long> ids = new ArrayList<>();
            if (n.has(JSON_KEY_GROUP_IDS) && n.get(JSON_KEY_GROUP_IDS).isArray()) {
                for (JsonNode x : n.get(JSON_KEY_GROUP_IDS)) {
                    if (x.isNumber()) {
                        ids.add(x.longValue());
                    }
                }
            }
            Long def = null;
            if (n.has(JSON_KEY_DEFAULT_GROUP_ID) && !n.get(JSON_KEY_DEFAULT_GROUP_ID).isNull()) {
                def = n.get(JSON_KEY_DEFAULT_GROUP_ID).asLong();
            }
            return new GroupMembership(ids, def);
        } catch (JsonProcessingException e) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "저장된 그룹 정보를 읽지 못했습니다.", e);
        }
    }

    private record GroupMembership(List<Long> groupIds, Long defaultGroupId) {
    }

    public SearchResultResponse<AccountRequestListItemResponse> list(AccountRequestListInternalRequest query) {
        if (query == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "조회 조건이 필요합니다.");
        }
        if (query.page() < 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "page는 0 이상이어야 합니다.");
        }
        if (query.size() <= 0 || query.size() > MAX_LIST_PAGE_SIZE) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "size는 1~" + MAX_LIST_PAGE_SIZE + " 범위여야 합니다.");
        }
        AccountRequestListFilterInternalRequest f = new AccountRequestListFilterInternalRequest(
                CommonUtil.blankToNull(query.status()),
                CommonUtil.blankToNull(query.requestedUseridContains()),
                CommonUtil.blankToNull(query.usernameContains()),
                CommonUtil.blankToNull(query.emailContains()),
                CommonUtil.blankToNull(query.phoneContains()),
                query.createdFrom(),
                query.createdTo());
        long total = accountRequestMapper.countList(f);
        int offset = query.page() * query.size();
        List<AccountRequestListItemResponse> items = AccountRequestListItemResponse.fromList(accountRequestMapper.selectList(f, offset, query.size()));
        return SearchResultResponse.of(total, query.page(), query.size(), items);
    }

    public AccountRequestDetailResponse getById(long id) {
        if (id <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        AccountRequestDetailResponse row = AccountRequestDetailResponse.from(accountRequestMapper.selectDetailById(id));
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return enrichDetail(row);
    }

    private AccountRequestDetailResponse enrichDetail(AccountRequestDetailResponse row) {
        GroupMembership m = readMembership(row.requestedGroupMembershipJson());
        return row.withGroupMembership(m.groupIds(), m.defaultGroupId());
    }

    @Transactional
    public void approve(long id, AccountRequestApproveRequest body, UserPrincipal principal) {
        if (id <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        UserPrincipal actor = requireActor(principal);
        AccountRequestApproveRequest safeBody = body != null ? body
                : new AccountRequestApproveRequest(null, null, null, null, null, null);
        AccountRequestDetailResponse reqRow = enrichDetail(loadPendingDetailOrThrow(id));
        // 직무 분리: 신청 아이디와 같은 계정으로는 승인할 수 없다(대소문자 무시, 기본 ON).
        selfApprovalGuard.assertNotSelfApproval(reqRow.requestedUserid(), actor.userId(), true);

        ApprovalResolved resolved = resolveApprovalFields(safeBody, reqRow);
        assertRoleExists(resolved.roleId());
        adminUserService.validateTenantGroupSelection(resolved.groupIds(), resolved.defaultGroupId());

        AdminUserCreateRequest createReq = buildCreateUserRequest(reqRow, resolved);
        AdminUserDetailResponse created = adminUserService.create(createReq, actor);
        if (created.userId() == null || created.userId().isBlank()) {
            throw new BusinessException(ErrorCode.INTERNAL_ERROR, "사용자 생성 결과를 확인할 수 없습니다.");
        }

        int updated = accountRequestMapper.updateApproved(id, created.userId(), actor.userId());
        if (updated == 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "신청 상태가 변경되어 승인할 수 없습니다.");
        }
    }

    private static UserPrincipal requireActor(UserPrincipal principal) {
        if (principal == null || principal.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        return principal;
    }

    private AccountRequestDetailResponse loadPendingDetailOrThrow(long id) {
        AccountRequestDetailResponse reqRow = AccountRequestDetailResponse.from(accountRequestMapper.selectDetailById(id));
        if (reqRow == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if (!STATUS_PENDING.equals(reqRow.status())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "처리할 수 없는 신청 상태입니다.");
        }
        return reqRow;
    }

    private void assertRoleExists(String roleId) {
        String t = roleId != null ? roleId.trim() : "";
        if (t.isEmpty() || cmsUserAdminMapper.countRoleById(t) == 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "유효하지 않은 역할입니다.");
        }
    }

    private record ApprovalResolved(
            String roleId,
            Long departmentId,
            OffsetDateTime validFrom,
            OffsetDateTime validUntil,
            List<Long> groupIds,
            Long defaultGroupId) {
    }

    private ApprovalResolved resolveApprovalFields(AccountRequestApproveRequest safeBody,
            AccountRequestDetailResponse reqRow) {
        String roleId = safeBody.roleId() != null ? safeBody.roleId() : reqRow.requestedRoleId();
        if (roleId == null || roleId.isBlank()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "역할을 선택하세요.");
        }

        Long departmentId = safeBody.departmentId() != null ? safeBody.departmentId() : reqRow.departmentId();
        if (departmentId != null && departmentId > 0
                && cmsUserAdminMapper.countEnabledDepartmentById(departmentId) == 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "활성화된 부서만 지정할 수 있습니다.");
        }
        if (departmentId != null && departmentId <= 0) {
            departmentId = null;
        }

        OffsetDateTime validFrom = safeBody.validFrom() != null ? safeBody.validFrom() : reqRow.validFrom();
        OffsetDateTime validUntil = safeBody.validUntil() != null ? safeBody.validUntil()
                : reqRow.validUntil();
        if (validFrom == null) {
            validFrom = OffsetDateTime.now();
        }
        if (validUntil == null) {
            validUntil = DEFAULT_VALID_UNTIL;
        }
        assertValidWindow(validFrom, validUntil);

        List<Long> groupIds = safeBody.groupIds() != null ? safeBody.groupIds() : reqRow.groupIds();
        Long defaultGroupId = safeBody.defaultGroupId() != null ? safeBody.defaultGroupId()
                : reqRow.defaultGroupId();
        if (groupIds == null) {
            groupIds = List.of();
        }
        return new ApprovalResolved(roleId, departmentId, validFrom, validUntil, groupIds, defaultGroupId);
    }

    private AdminUserCreateRequest buildCreateUserRequest(AccountRequestDetailResponse reqRow,
            ApprovalResolved resolved) {
        AdminUserCreateRequest createReq = new AdminUserCreateRequest(
                reqRow.requestedUserid(),
                null,
                reqRow.email(),
                ACCOUNT_STATUS_ACTIVE,
                resolved.roleId(),
                reqRow.username(),
                resolved.departmentId(),
                reqRow.phone(),
                resolved.validFrom(),
                resolved.validUntil(),
                resolved.groupIds(),
                resolved.defaultGroupId());
        return createReq;
    }

    @Transactional
    public void reject(long id, AccountRequestRejectRequest body, UserPrincipal principal) {
        if (id <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if (principal == null || principal.userId() == null) {
            throw new BusinessException(ErrorCode.UNAUTHORIZED);
        }
        AccountRequestRejectRequest safeBody = body != null ? body : new AccountRequestRejectRequest(null);
        AccountRequestDetailResponse reqRow = AccountRequestDetailResponse.from(accountRequestMapper.selectDetailById(id));
        if (reqRow == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        if (!STATUS_PENDING.equals(reqRow.status())) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "처리할 수 없는 신청 상태입니다.");
        }
        String reason = CommonUtil.blankToNull(safeBody.rejectReason());
        int updated = accountRequestMapper.updateRejected(id, reason, principal.userId());
        if (updated == 0) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "신청 상태가 변경되어 거절할 수 없습니다.");
        }
    }
}
