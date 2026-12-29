package com.sunset.cms.author.stat.contentusage.service;

import com.sunset.cms.common.dto.response.ContentResponse;

import com.sunset.cms.author.stat.contentusage.dto.response.AdminContentUsageStatsOverviewResponse;
import com.sunset.cms.author.stat.contentusage.dto.response.AdminContentUsageTopContentResponse;
import com.sunset.cms.author.stat.contentusage.dto.response.AdminStatsDailyCountResponse;
import com.sunset.cms.author.stat.contentusage.dto.response.AdminStatsLabelCountResponse;
import com.sunset.cms.author.stat.contentusage.mapper.ContentUsageStatsMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * ContentUsageStatsService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
@Service
@RequiredArgsConstructor
public class ContentUsageStatsService {

    private static final ZoneId STAT_ZONE = ZoneId.of("Asia/Seoul");
    private static final int MAX_RANGE_DAYS = 400;
    private static final int TOP_REFERRERS_LIMIT = 7;
    private static final int TOP_DEVICES_LIMIT = 7;
    private static final int MOBILE_DISTRIBUTION_LIMIT = 3;
    private static final int TOP_TEMPLATES_LIMIT = 10;
    private static final int TOP_TAXONOMY_GROUPS_LIMIT = 10;
    private static final int TOP_TAXONOMY_PATHS_LIMIT = 12;
    private static final int TOP_CONTENTS_LIMIT = 10;

    private final ContentUsageStatsMapper contentUsageStatsMapper;

    @Transactional(readOnly = true)
    public AdminContentUsageStatsOverviewResponse overview(LocalDate from, LocalDate to) {
        DateRange range = normalizeRange(from, to);
        List<AdminStatsDailyCountResponse> viewsDaily = fillMissingDaysWithZero(
                range.from(), range.to(), AdminStatsDailyCountResponse.fromList(contentUsageStatsMapper.selectViewsDaily(range.from(), range.to())));
        long totalViews = contentUsageStatsMapper.sumViewsBetween(range.from(), range.to());
        long viewedContentCount = contentUsageStatsMapper.countViewedContentsBetween(range.from(), range.to());
        long peakDailyViews = Objects.requireNonNullElse(
                contentUsageStatsMapper.maxDailyViewsBetween(range.from(), range.to()), 0L);
        long spanDays = ChronoUnit.DAYS.between(range.from(), range.to()) + 1L;
        long averageDailyViews = spanDays <= 0L ? 0L : Math.round((double) totalViews / (double) spanDays);

        List<AdminStatsLabelCountResponse> referrerDistribution =
                Objects.requireNonNullElse(AdminStatsLabelCountResponse.fromList(contentUsageStatsMapper.selectTopReferrers(range.from(), range.to())), List.of());
        if (referrerDistribution.size() > TOP_REFERRERS_LIMIT) {
            referrerDistribution = referrerDistribution.subList(0, TOP_REFERRERS_LIMIT);
        }
        List<AdminStatsLabelCountResponse> deviceDistribution =
                Objects.requireNonNullElse(AdminStatsLabelCountResponse.fromList(contentUsageStatsMapper.selectTopDevices(range.from(), range.to())), List.of());
        if (deviceDistribution.size() > TOP_DEVICES_LIMIT) {
            deviceDistribution = deviceDistribution.subList(0, TOP_DEVICES_LIMIT);
        }
        List<AdminStatsLabelCountResponse> mobileDistribution =
                Objects.requireNonNullElse(AdminStatsLabelCountResponse.fromList(contentUsageStatsMapper.selectMobileViews(range.from(), range.to())), List.of());
        if (mobileDistribution.size() > MOBILE_DISTRIBUTION_LIMIT) {
            mobileDistribution = mobileDistribution.subList(0, MOBILE_DISTRIBUTION_LIMIT);
        }
        List<AdminStatsLabelCountResponse> templateViewDistribution = Objects.requireNonNullElse(
                AdminStatsLabelCountResponse.fromList(contentUsageStatsMapper.selectTemplateViews(range.from(), range.to())), List.of());
        if (templateViewDistribution.size() > TOP_TEMPLATES_LIMIT) {
            templateViewDistribution = templateViewDistribution.subList(0, TOP_TEMPLATES_LIMIT);
        }
        List<AdminStatsLabelCountResponse> taxonomyGroupViewDistribution = Objects.requireNonNullElse(
                AdminStatsLabelCountResponse.fromList(contentUsageStatsMapper.selectTaxonomyGroupViews(range.from(), range.to())), List.of());
        if (taxonomyGroupViewDistribution.size() > TOP_TAXONOMY_GROUPS_LIMIT) {
            taxonomyGroupViewDistribution = taxonomyGroupViewDistribution.subList(0, TOP_TAXONOMY_GROUPS_LIMIT);
        }
        List<AdminStatsLabelCountResponse> taxonomyPathViewDistribution = Objects.requireNonNullElse(
                AdminStatsLabelCountResponse.fromList(contentUsageStatsMapper.selectTaxonomyPathViews(range.from(), range.to())), List.of());
        if (taxonomyPathViewDistribution.size() > TOP_TAXONOMY_PATHS_LIMIT) {
            taxonomyPathViewDistribution = taxonomyPathViewDistribution.subList(0, TOP_TAXONOMY_PATHS_LIMIT);
        }
        List<AdminContentUsageTopContentResponse> topContentRows =
                Objects.requireNonNullElse(AdminContentUsageTopContentResponse.fromList(contentUsageStatsMapper.selectTopContents(range.from(), range.to())), List.of());
        if (topContentRows.size() > TOP_CONTENTS_LIMIT) {
            topContentRows = topContentRows.subList(0, TOP_CONTENTS_LIMIT);
        }

        return new AdminContentUsageStatsOverviewResponse(
                totalViews,
                viewedContentCount,
                averageDailyViews,
                peakDailyViews,
                viewsDaily,
                referrerDistribution,
                deviceDistribution,
                mobileDistribution,
                templateViewDistribution,
                taxonomyGroupViewDistribution,
                taxonomyPathViewDistribution,
                topContentRows);
    }

    private DateRange normalizeRange(LocalDate from, LocalDate to) {
        LocalDate today = LocalDate.now(STAT_ZONE);
        LocalDate safeTo = today;
        if (to != null && !to.isAfter(today)) {
            safeTo = to;
        }
        LocalDate safeFrom = from == null ? safeTo.minusDays(6) : from;
        if (safeTo.isBefore(safeFrom)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "to는 from 이상이어야 합니다.");
        }
        long spanDays = ChronoUnit.DAYS.between(safeFrom, safeTo) + 1L;
        if (spanDays > MAX_RANGE_DAYS) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "조회 기간은 최대 " + MAX_RANGE_DAYS + "일까지 가능합니다.");
        }
        return new DateRange(safeFrom, safeTo);
    }

    private static List<AdminStatsDailyCountResponse> fillMissingDaysWithZero(
            LocalDate from, LocalDate toInclusive, List<AdminStatsDailyCountResponse> rows) {
        Map<LocalDate, Long> byDate = new LinkedHashMap<>();
        List<AdminStatsDailyCountResponse> safeRows = rows != null ? rows : List.of();
        for (AdminStatsDailyCountResponse row : safeRows) {
            if (row.statDate() != null) {
                byDate.put(row.statDate(), row.count() == null ? 0L : row.count());
            }
        }
        List<AdminStatsDailyCountResponse> out = new ArrayList<>();
        for (LocalDate date = from; !date.isAfter(toInclusive); date = date.plusDays(1)) {
            out.add(new AdminStatsDailyCountResponse(date, byDate.getOrDefault(date, 0L)));
        }
        return out;
    }

    private record DateRange(LocalDate from, LocalDate to) {}
}
