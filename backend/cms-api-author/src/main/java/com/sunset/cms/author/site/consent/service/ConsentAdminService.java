package com.sunset.cms.author.site.consent.service;

import com.sunset.cms.author.site.consent.dto.request.PrivacyPolicyUpdateRequest;
import com.sunset.cms.author.site.consent.dto.response.ConsentRecordPageResponse;
import com.sunset.cms.author.site.consent.dto.response.ConsentRecordResponse;
import com.sunset.cms.author.site.consent.dto.response.ConsentStatsResponse;
import com.sunset.cms.author.site.consent.dto.response.PrivacyPolicyResponse;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.siteconfig.dto.response.ConsentRecordInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.ConsentStatsInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.PrivacyPolicyInternalResponse;
import com.sunset.cms.infra.siteconfig.mapper.SiteConfigMapper;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 동의·개인정보 관리자 서비스: 처리방침 저장(버전 상승)과 동의 기록 조회.
 */
@Service
@RequiredArgsConstructor
public class ConsentAdminService {

    private static final Set<String> ACTIONS = Set.of("GRANT", "DENY", "WITHDRAW");
    private static final int MAX_PAGE_SIZE = 100;

    private final SiteConfigMapper siteConfigMapper;
    private final SiteConfigService siteConfigService;

    @Transactional(readOnly = true)
    public PrivacyPolicyResponse policy() {
        return toPolicyResponse(siteConfigMapper.selectPrivacyPolicy());
    }

    @Transactional
    public PrivacyPolicyResponse updatePolicy(PrivacyPolicyUpdateRequest request, String actorUserId) {
        siteConfigMapper.upsertPrivacyPolicy(
                request.title().trim(),
                request.body().trim(),
                request.bannerMessage().trim(),
                request.effectiveAt(),
                request.published(),
                actorUserId);
        siteConfigService.invalidate();
        return toPolicyResponse(siteConfigMapper.selectPrivacyPolicy());
    }

    @Transactional(readOnly = true)
    public ConsentRecordPageResponse records(String action, int page, int size) {
        String normalizedAction = normalizeAction(action);
        int safePage = Math.max(0, page);
        int safeSize = Math.min(MAX_PAGE_SIZE, Math.max(1, size));
        List<ConsentRecordResponse> items = siteConfigMapper
                .selectConsentRecords(normalizedAction, safeSize, safePage * safeSize)
                .stream()
                .map(ConsentAdminService::toRecordResponse)
                .toList();
        long total = siteConfigMapper.countConsentRecords(normalizedAction);
        return new ConsentRecordPageResponse(items, total, safePage, safeSize);
    }

    @Transactional(readOnly = true)
    public ConsentStatsResponse stats() {
        ConsentStatsInternalResponse stats = siteConfigMapper.selectConsentStats();
        long decided = stats.grantCount() + stats.denyCount();
        Double consentRate = decided == 0 ? null : (double) stats.grantCount() / decided;
        return new ConsentStatsResponse(
                stats.grantCount(), stats.denyCount(), stats.withdrawCount(),
                stats.totalCount(), consentRate);
    }

    private String normalizeAction(String action) {
        if (action == null || action.isBlank()) {
            return null;
        }
        String normalized = action.trim().toUpperCase();
        if (!ACTIONS.contains(normalized)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "알 수 없는 동의 구분입니다.");
        }
        return normalized;
    }

    private PrivacyPolicyResponse toPolicyResponse(PrivacyPolicyInternalResponse row) {
        if (row == null) {
            return new PrivacyPolicyResponse(0, "", "", "", null, false, null, null);
        }
        return new PrivacyPolicyResponse(
                row.version(), row.title(), row.body(), row.bannerMessage(),
                row.effectiveAt(), row.published(), row.updatedBy(), row.updatedAt());
    }

    private static ConsentRecordResponse toRecordResponse(ConsentRecordInternalResponse row) {
        return new ConsentRecordResponse(
                row.id(),
                prefix(row.visitorKeyHash()),
                row.action(),
                row.policyVersion(),
                prefix(row.ipHash()),
                row.userAgent(),
                row.createdAt());
    }

    private static String prefix(String hash) {
        if (hash == null) {
            return null;
        }
        return hash.length() <= 12 ? hash : hash.substring(0, 12);
    }
}
