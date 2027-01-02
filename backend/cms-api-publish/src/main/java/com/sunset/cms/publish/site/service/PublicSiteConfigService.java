package com.sunset.cms.publish.site.service;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.infra.siteconfig.SiteFeature;
import com.sunset.cms.infra.siteconfig.dto.request.ConsentRecordInsertInternalRequest;
import com.sunset.cms.infra.siteconfig.dto.response.PrivacyPolicyInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.SiteBrandingInternalResponse;
import com.sunset.cms.infra.siteconfig.mapper.SiteConfigMapper;
import com.sunset.cms.infra.siteconfig.service.SiteConfigService;
import com.sunset.cms.infra.storage.ObjectStorage;
import com.sunset.cms.publish.site.dto.request.ConsentRecordRequest;
import com.sunset.cms.publish.site.dto.response.PublicPrivacyPolicyResponse;
import com.sunset.cms.publish.site.dto.response.PublicSiteConfigResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 공개 사이트 설정 조회와 동의 기록.
 *
 * <p>동의 기록은 방문자 키와 IP를 SHA-256 해시로만 저장한다. 동의(GRANT)·
 * 거부(DENY)는 현재 처리방침 버전에 대한 결정만 받는다(옛 버전에 대한
 * 기록이 현재 동의로 오인되지 않게). 철회(WITHDRAW)는 버전과 무관하게
 * 항상 받는다. 동의 배너 토글이 꺼져 있어도 철회는 계속 기록한다.</p>
 */
@Service
@RequiredArgsConstructor
public class PublicSiteConfigService {

    private final SiteConfigService siteConfigService;
    private final SiteConfigMapper siteConfigMapper;
    private final ObjectStorage objectStorage;

    /** 브랜딩 파일 본체와 확정된 Content-Type. */
    public record BrandingFile(byte[] bytes, String contentType) {
    }

    @Transactional(readOnly = true)
    public PublicSiteConfigResponse config() {
        SiteBrandingInternalResponse branding = siteConfigService.branding();
        PrivacyPolicyInternalResponse policy = siteConfigService.privacyPolicy();
        Map<String, Boolean> features = new LinkedHashMap<>();
        siteConfigService.featureStates()
                .forEach((feature, enabled) -> features.put(feature.name(), enabled));
        boolean policyPublished = policy != null && policy.published();
        return new PublicSiteConfigResponse(
                new PublicSiteConfigResponse.Branding(
                        branding == null ? null : branding.siteName(),
                        branding == null ? null : branding.primaryColor(),
                        branding != null && branding.logoFileKey() != null,
                        branding != null && branding.faviconFileKey() != null,
                        branding == null || branding.updatedAt() == null
                                ? 0L
                                : branding.updatedAt().toEpochSecond()),
                features,
                new PublicSiteConfigResponse.Consent(
                        policyPublished && siteConfigService.isEnabled(SiteFeature.CONSENT_BANNER),
                        policyPublished,
                        policy == null ? 0 : policy.version(),
                        policy == null ? null : policy.bannerMessage()));
    }

    @Transactional(readOnly = true)
    public BrandingFile logoFile() {
        SiteBrandingInternalResponse branding = siteConfigService.branding();
        if (branding == null || branding.logoFileKey() == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "등록된 로고가 없습니다.");
        }
        return new BrandingFile(
                objectStorage.getObjectBytes(branding.logoFileKey()), branding.logoContentType());
    }

    @Transactional(readOnly = true)
    public BrandingFile faviconFile() {
        SiteBrandingInternalResponse branding = siteConfigService.branding();
        if (branding == null || branding.faviconFileKey() == null) {
            throw new BusinessException(ErrorCode.RESOURCE_NOT_FOUND, "등록된 파비콘이 없습니다.");
        }
        return new BrandingFile(
                objectStorage.getObjectBytes(branding.faviconFileKey()),
                branding.faviconContentType());
    }

    @Transactional(readOnly = true)
    public PublicPrivacyPolicyResponse privacyPolicy() {
        PrivacyPolicyInternalResponse policy = siteConfigService.privacyPolicy();
        if (policy == null || !policy.published()) {
            throw new BusinessException(
                    ErrorCode.RESOURCE_NOT_FOUND, "공개된 개인정보 처리방침이 없습니다.");
        }
        return new PublicPrivacyPolicyResponse(
                policy.version(), policy.title(), policy.body(),
                policy.effectiveAt(), policy.updatedAt());
    }

    @Transactional
    public boolean recordConsent(ConsentRecordRequest request, String clientIp, String userAgent) {
        PrivacyPolicyInternalResponse policy = siteConfigService.privacyPolicy();
        if (policy == null || !policy.published()) {
            throw new BusinessException(
                    ErrorCode.RESOURCE_NOT_FOUND, "공개된 개인정보 처리방침이 없습니다.");
        }
        boolean withdraw = "WITHDRAW".equals(request.action());
        if (!withdraw && request.policyVersion() != policy.version()) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "처리방침이 변경되었습니다. 최신 내용을 확인한 뒤 다시 선택해 주세요.");
        }
        siteConfigMapper.insertConsentRecord(new ConsentRecordInsertInternalRequest(
                hash(request.visitorKey()),
                request.action(),
                withdraw ? policy.version() : request.policyVersion(),
                clientIp == null || clientIp.isBlank() ? null : hash(clientIp.trim()),
                truncate(userAgent, 300)));
        return true;
    }

    static String hash(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256을 사용할 수 없습니다.", e);
        }
    }

    private static String truncate(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        if (trimmed.isEmpty()) {
            return null;
        }
        return trimmed.length() <= maxLength ? trimmed : trimmed.substring(0, maxLength);
    }
}
