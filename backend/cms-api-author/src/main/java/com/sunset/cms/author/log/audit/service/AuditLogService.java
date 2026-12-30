package com.sunset.cms.author.log.audit.service;

import com.sunset.cms.author.log.audit.dto.request.AuditLogListInternalRequest;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.audit.AuditLog;
import com.sunset.cms.infra.audit.AuditLogMapper;
import com.sunset.cms.infra.audit.AuditLogInternalRequest;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 감사 로그 조회(목록/단건).
 * <p>컨트롤러의 파라미터 정규화/검증/목록 번호 계산을 이곳으로 내린다.</p>
 */
@Service
@RequiredArgsConstructor
public class AuditLogService {

    private static final int MAX_SIZE = 100;

    private static final Set<String> ALLOWED_SCOPES = Set.of("WORK", "ACCESS");
    private static final Set<String> ALLOWED_ACCESS_TYPES = Set.of("LOGIN", "LOGOUT", "FORCED_LOGIN");

    private final AuditLogMapper auditLogMapper;

    @Transactional(readOnly = true)
    public AuditLog getById(Long id) {
        if (id == null || id <= 0) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        AuditLog row = auditLogMapper.selectById(id);
        if (row == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND);
        }
        return row;
    }

    /**
     * 웹 쿼리스트링을 그대로 받아 목록 조회(컨트롤러는 DTO 조립 없이 서비스만 호출).
     */
    @Transactional(readOnly = true)
    public SearchResultResponse<AuditLog> list(AuditLogListInternalRequest raw) {
        if (raw == null) {
            return SearchResultResponse.of(0L, 0, 20, List.of());
        }
        int page = CommonUtil.normalizePage(raw.page());
        int size = CommonUtil.normalizePageSize(raw.size(), MAX_SIZE, 20);
        int offset = page * size;

        AuditLogInternalRequest q = new AuditLogInternalRequest();
        q.setId(raw.id());
        q.setUserId(CommonUtil.blankToNull(raw.userId()));
        q.setAccessType(CommonUtil.parseAllowedUpperOrNull(raw.accessType(), ALLOWED_ACCESS_TYPES));
        q.setUsernameContains(CommonUtil.blankToNull(raw.username()));
        q.setCmsUsernameContains(CommonUtil.blankToNull(raw.cmsUsername()));
        q.setRole(CommonUtil.blankToNull(raw.role()));
        q.setActionType(CommonUtil.blankToNull(raw.actionType()));
        q.setResourceType(CommonUtil.blankToNull(raw.resourceType()));
        q.setResourceId(raw.resourceId());
        q.setResourceSlugContains(CommonUtil.blankToNull(raw.resourceSlug()));
        q.setRequestUriContains(CommonUtil.blankToNull(raw.requestUri()));
        q.setHttpMethod(CommonUtil.blankToNull(raw.httpMethod()));
        q.setClientIpContains(CommonUtil.blankToNull(raw.clientIp()));
        q.setUserAgentContains(CommonUtil.blankToNull(raw.userAgent()));
        q.setSuccess(raw.success());
        q.setResponseStatus(raw.responseStatus());
        q.setTraceIdContains(CommonUtil.blankToNull(raw.traceId()));
        q.setErrorCodeContains(CommonUtil.blankToNull(raw.errorCode()));
        q.setErrorMessageContains(CommonUtil.blankToNull(raw.errorMessage()));
        q.setCreatedFrom(raw.from());
        q.setCreatedTo(raw.to());
        q.setSortBy(CommonUtil.blankToNull(raw.sortBy()));
        q.setSortDir(CommonUtil.blankToNull(raw.sortDir()));
        q.setAuditScope(CommonUtil.parseAllowedUpperOrNull(raw.scope(), ALLOWED_SCOPES));
        q.setOffset(offset);
        q.setLimit(size);

        List<AuditLog> items = auditLogMapper.selectList(q);
        long total = auditLogMapper.countByFilter(q);
        CommonUtil.applyDescendingListNoBoxed(items, total, offset, AuditLog::setListNo);

        return SearchResultResponse.of(total, page, size, items == null ? List.of() : items);
    }
}
