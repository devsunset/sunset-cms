package com.sunset.cms.author.geo.service;

import com.sunset.cms.author.geo.dto.response.GeoResponses.Issue;
import com.sunset.cms.author.geo.dto.response.GeoResponses.PublishReadinessResponse;
import com.sunset.cms.author.geo.mapper.GeoMapper;
import com.sunset.cms.author.geo.service.GeoMetadataReader.Financial;
import com.sunset.cms.author.geo.service.GeoMetadataReader.View;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 금융 콘텐츠 배포 준비 상태(출처·기준일·면책·검수) 판정과 배포 검사 연동.
 *
 * <p>모드는 환경 변수 {@code CMS_GEO_PUBLISH_GATE_MODE}(WARN|BLOCK)로
 * 설정한다. 기본값 WARN인 이유: 금융 규칙 필드(page.financial)가 신규
 * 도입이라 기존 콘텐츠 대부분이 미입력 상태이며, 처음부터 BLOCK이면
 * 정상 배포까지 막힌다. 필드 입력이 자리 잡은 뒤 운영에서 BLOCK으로
 * 전환하는 단계적 도입을 전제로 한다. 금융 콘텐츠가 아닌 경우
 * {@code page.financial.applicable=false}로 명시하면 검사를 건너뛴다.</p>
 *
 * <p>배포 검사(checkMetadata/create)는 기존 코드 4종(SEO_TITLE,
 * SEO_DESCRIPTION, KEYWORDS, GEO_TARGET)을 실제 메타데이터로 판정하고
 * 금융 코드 4종을 추가한다. 예전처럼 무조건 PASS로 적재하지 않는다.</p>
 */
@Service
public class GeoPublishReadinessService {

    /** 배포 검사 1건 결과(DeployService가 응답 DTO로 변환). */
    public record GeoCheckResult(String checkCode, String status, String message) {
    }

    private static final Set<String> REVIEWED_STATUSES =
            Set.of("APPROVED", "REVIEWED", "검수완료", "승인", "승인완료");
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private final GeoMapper geoMapper;
    private final String gateMode;

    public GeoPublishReadinessService(
            GeoMapper geoMapper,
            @Value("${cms.geo.publish-gate.mode:${CMS_GEO_PUBLISH_GATE_MODE:WARN}}") String gateMode) {
        this.geoMapper = geoMapper;
        this.gateMode = normalizeMode(gateMode);
    }

    public String mode() {
        return gateMode;
    }

    public boolean blockMode() {
        return "BLOCK".equals(gateMode);
    }

    static String normalizeMode(String raw) {
        return raw != null && "BLOCK".equals(raw.trim().toUpperCase(Locale.ROOT)) ? "BLOCK" : "WARN";
    }

    @Transactional(readOnly = true)
    public PublishReadinessResponse readiness(long contentId) {
        GeoContentSnapshot snapshot = loadSnapshot(contentId);
        List<Issue> issues = financialIssues(snapshot, OffsetDateTime.now());
        boolean ready = !blockMode() || issues.isEmpty();
        return new PublishReadinessResponse(contentId, ready, gateMode, issues, snapshot.source());
    }

    /**
     * 배포 검사 전체 목록. SEO/GEO 4종은 WARN까지만(배포 차단 없음),
     * 금융 4종은 BLOCK 모드에서 FAIL, WARN 모드에서 WARN이다.
     */
    @Transactional(readOnly = true)
    public List<GeoCheckResult> deployChecks(long contentId) {
        GeoContentSnapshot snapshot = loadSnapshot(contentId);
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

        List<Issue> issues = financialIssues(snapshot, OffsetDateTime.now());
        out.add(financialCheck("FINANCIAL_SOURCE", issues,
                Set.of("MISSING_SOURCE", "MISSING_SOURCE_URL")));
        out.add(financialCheck("FINANCIAL_AS_OF_DATE", issues,
                Set.of("MISSING_AS_OF_DATE", "INVALID_AS_OF_DATE", "FUTURE_AS_OF_DATE")));
        out.add(financialCheck("FINANCIAL_DISCLAIMER", issues,
                Set.of("MISSING_DISCLAIMER")));
        out.add(financialCheck("FINANCIAL_REVIEW", issues,
                Set.of("REVIEW_NOT_APPROVED")));
        return out;
    }

    /** BLOCK 모드에서 배포 신청을 막아야 하는지. */
    public boolean hasBlockingFailure(List<GeoCheckResult> checks) {
        return blockMode() && checks.stream().anyMatch(c -> "FAIL".equals(c.status()));
    }

    /**
     * 금융 규칙 이슈 목록. WARN 모드 severity=WARN, BLOCK 모드 severity=ERROR.
     * applicable=false면 빈 목록이다.
     */
    public List<Issue> financialIssues(GeoContentSnapshot snapshot, OffsetDateTime now) {
        View v = snapshot.view();
        Financial f = v.financial();
        if (!f.applicable()) {
            return List.of();
        }
        String severity = blockMode() ? "ERROR" : "WARN";
        List<Issue> issues = new ArrayList<>();
        if (f.source().isBlank()) {
            issues.add(new Issue("MISSING_SOURCE",
                    "금융 출처명(page.financial.source)이 없습니다.", severity));
        }
        if (f.sourceUrl().isBlank()) {
            issues.add(new Issue("MISSING_SOURCE_URL",
                    "금융 출처 URL(page.financial.sourceUrl)이 없습니다.", severity));
        }
        if (f.asOfDate().isBlank()) {
            issues.add(new Issue("MISSING_AS_OF_DATE",
                    "금융 기준일(page.financial.asOfDate)이 없습니다.", severity));
        } else {
            LocalDate asOf = GeoScoreEvaluator.parseDate(f.asOfDate());
            if (asOf == null) {
                issues.add(new Issue("INVALID_AS_OF_DATE",
                        "금융 기준일 형식이 올바르지 않습니다(yyyy-MM-dd): " + f.asOfDate(), severity));
            } else if (asOf.isAfter(now.atZoneSameInstant(SEOUL).toLocalDate())) {
                issues.add(new Issue("FUTURE_AS_OF_DATE",
                        "금융 기준일이 미래입니다: " + asOf, severity));
            }
        }
        if (f.disclaimer().isBlank() && !GeoScoreEvaluator.hasDisclaimerPattern(v.bodyText())) {
            issues.add(new Issue("MISSING_DISCLAIMER",
                    "면책 문구(page.financial.disclaimer)가 없습니다.", severity));
        }
        if (!isReviewed(snapshot, f)) {
            issues.add(new Issue("REVIEW_NOT_APPROVED",
                    "검수 완료 상태가 아닙니다. page.financial.reviewStatus를 APPROVED로 기록하거나 콘텐츠 검수를 완료하세요.",
                    severity));
        }
        return issues;
    }

    /**
     * 검수 판정: 명시적 reviewStatus 승인, 또는 활성 리비전이 병합(MERGED)된
     * 상태, 또는 이미 발행(PUBLISHED)된 콘텐츠는 검수를 거친 것으로 본다.
     */
    static boolean isReviewed(GeoContentSnapshot snapshot, Financial f) {
        if (REVIEWED_STATUSES.contains(f.reviewStatus().trim().toUpperCase(Locale.ROOT))
                || REVIEWED_STATUSES.contains(f.reviewStatus().trim())) {
            return true;
        }
        if ("MERGED".equals(snapshot.workflowStatus())) {
            return true;
        }
        return "PUBLISHED".equals(snapshot.serviceStatus());
    }

    GeoContentSnapshot loadSnapshot(long contentId) {
        var row = geoMapper.selectContentSnapshot(contentId);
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

    private GeoCheckResult financialCheck(String code, List<Issue> issues, Set<String> issueCodes) {
        List<String> messages = issues.stream()
                .filter(i -> issueCodes.contains(i.code()))
                .map(Issue::message)
                .toList();
        if (messages.isEmpty()) {
            return new GeoCheckResult(code, "PASS", null);
        }
        return new GeoCheckResult(code, blockMode() ? "FAIL" : "WARN", String.join(" ", messages));
    }

    private static String nullToEmpty(String s) {
        return s == null ? "" : s.trim();
    }
}
