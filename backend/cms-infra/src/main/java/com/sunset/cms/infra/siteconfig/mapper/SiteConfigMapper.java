package com.sunset.cms.infra.siteconfig.mapper;

import com.sunset.cms.infra.siteconfig.dto.request.ConsentRecordInsertInternalRequest;
import com.sunset.cms.infra.siteconfig.dto.response.ConsentRecordInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.ConsentStatsInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.PrivacyPolicyInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.SiteBrandingInternalResponse;
import com.sunset.cms.infra.siteconfig.dto.response.SiteFeatureSettingInternalResponse;
import java.time.LocalDate;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

/**
 * 브랜딩·사이트 설정 토글·동의/개인정보 데이터 접근 계약.
 *
 * <p>Author(관리자 저장)와 Publish(공개 조회·게이트)가 같은 테이블을 읽어야
 * 하므로 공유 모듈(cms-infra)에 둔다. 단일 행 설정은 행이 없을 수도 있어
 * 조회가 null을 돌려줄 수 있고, 저장은 upsert로 행을 보장한다.</p>
 */
@Mapper
public interface SiteConfigMapper {

    SiteBrandingInternalResponse selectBranding();

    void upsertBrandingText(
            @Param("siteName") String siteName,
            @Param("primaryColor") String primaryColor,
            @Param("updatedBy") String updatedBy);

    void upsertBrandingLogo(
            @Param("fileKey") String fileKey,
            @Param("contentType") String contentType,
            @Param("updatedBy") String updatedBy);

    void upsertBrandingFavicon(
            @Param("fileKey") String fileKey,
            @Param("contentType") String contentType,
            @Param("updatedBy") String updatedBy);

    List<SiteFeatureSettingInternalResponse> selectFeatureSettings();

    void upsertFeatureSetting(
            @Param("featureCode") String featureCode,
            @Param("enabled") boolean enabled,
            @Param("updatedBy") String updatedBy);

    PrivacyPolicyInternalResponse selectPrivacyPolicy();

    /** 본문 저장 시 버전을 1 올린다(동의 배너 재표시 기준). */
    void upsertPrivacyPolicy(
            @Param("title") String title,
            @Param("body") String body,
            @Param("bannerMessage") String bannerMessage,
            @Param("effectiveAt") LocalDate effectiveAt,
            @Param("published") boolean published,
            @Param("updatedBy") String updatedBy);

    void insertConsentRecord(@Param("req") ConsentRecordInsertInternalRequest req);

    List<ConsentRecordInternalResponse> selectConsentRecords(
            @Param("action") String action,
            @Param("limit") int limit,
            @Param("offset") int offset);

    long countConsentRecords(@Param("action") String action);

    ConsentStatsInternalResponse selectConsentStats();
}
