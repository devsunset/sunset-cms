package com.sunset.cms.author.site.geo.service;

import com.sunset.cms.author.site.geo.dto.response.GeoIssueResponse;
import com.sunset.cms.author.site.geo.dto.response.PublishReadinessResponse;
import com.sunset.cms.author.site.geo.dto.response.GeoContentInternalResponse;
import com.sunset.cms.author.site.geo.mapper.GeoMapper;
import com.sunset.cms.author.site.geo.service.support.GeoMetadataReader.View;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.sunset.cms.author.site.geo.service.support.GeoContentSnapshot;
import com.sunset.cms.author.site.geo.service.support.GeoMetadataReader;

/**
 * 배포 준비 상태(SEO/GEO 메타데이터 경고) 판정과 배포 검사 연동.
 *
 * <p>검사는 경고(WARN)까지만 낸다. 배포를 차단하는 게이트는 없으며,
 * 배포 신청은 경고가 있어도 그대로 진행된다. 배포 검사
 * (checkMetadata/create)는 코드 4종(SEO_TITLE, SEO_DESCRIPTION,
 * KEYWORDS, GEO_TARGET)을 실제 메타데이터로 판정한다. 예전처럼
 * 무조건 PASS로 적재하지 않는다.</p>
 */
@Service
public class GeoPublishReadinessService {

    /** 배포 검사 1건 결과(DeployService가 응답 DTO로 변환). */
    public record GeoCheckResult(String checkCode, String status, String message) {
    }

    private final GeoMapper geoMapper;

    public GeoPublishReadinessService(GeoMapper geoMapper) {
        this.geoMapper = geoMapper;
    }

    /**
     * 배포 준비 상태. ready는 항상 true다(차단 게이트 없음).
     * issues는 배포 전에 보완하면 좋은 SEO/GEO 경고 목록이다.
     */
    @Transactional(readOnly = true)
    public PublishReadinessResponse readiness(long contentId) {
        GeoContentSnapshot snapshot = loadSnapshot(contentId);
        List<GeoIssueResponse> issues = checks(snapshot).stream()
                .filter(c -> "WARN".equals(c.status()))
                .map(c -> new GeoIssueResponse(c.checkCode(), c.message(), "WARN"))
                .toList();
        return new PublishReadinessResponse(contentId, true, issues, snapshot.source());
    }

    /** 배포 검사 전체 목록. SEO/GEO 4종, WARN까지만(배포 차단 없음). */
    @Transactional(readOnly = true)
    public List<GeoCheckResult> deployChecks(long contentId) {
        return checks(loadSnapshot(contentId));
    }

    private List<GeoCheckResult> checks(GeoContentSnapshot snapshot) {
        View v = snapshot.view();
        List<GeoCheckResult> out = new ArrayList<>();
        out.add(check("SEO_TITLE",
                !v.seoTitle().isBlank() || !nullToEmpty(snapshot.title()).isBlank(),
                "SEO 제목이 없습니다."));
        out.add(check("SEO_DESCRIPTION",
                !v.seoDescription().isBlank() || !v.aiSummary().isBlank(),
                "SEO 설명과 AI 요약이 모두 없습니다."));
        out.add(check("KEYWORDS",
                !v.keywords().isEmpty() || !v.tags().isEmpty(),
                "키워드와 태그가 모두 없습니다."));
        out.add(check("GEO_TARGET",
                !v.aiSummary().isBlank() || !v.aiKeyPoints().isEmpty(),
                "AI 요약과 핵심 포인트가 모두 없습니다. GEO 인용 대상 정보가 부족합니다."));
        return out;
    }

    GeoContentSnapshot loadSnapshot(long contentId) {
        GeoContentInternalResponse row = geoMapper.selectContentSnapshot(contentId);
        if (row == null) {
            throw new BusinessException(ErrorCode.CONTENT_NOT_FOUND, "콘텐츠를 찾을 수 없습니다: " + contentId);
        }
        return GeoContentSnapshot.from(row);
    }

    private GeoCheckResult check(String code, boolean pass, String warnMessage) {
        return pass
                ? new GeoCheckResult(code, "PASS", null)
                : new GeoCheckResult(code, "WARN", warnMessage);
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s.trim();
    }
}
