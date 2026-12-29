package com.sunset.cms.author.stat.content.service;

import com.sunset.cms.author.stat.content.dto.response.AdminContentTypeStatsResponse;

import com.sunset.cms.author.stat.content.dto.response.AdminContentTaxonomyHierarchyResponse;

import com.sunset.cms.author.stat.content.mapper.ContentStatsMapper;
import com.sunset.cms.author.stat.content.dto.response.AdminContentStatsOverviewResponse;
import com.sunset.cms.author.stat.content.dto.response.AdminStatsDailyCountResponse;
import com.sunset.cms.author.stat.content.dto.response.AdminStatsLabelCountResponse;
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

@Service
@RequiredArgsConstructor
/**
 * ContentStatsService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class ContentStatsService {

    private static final ZoneId STAT_ZONE = ZoneId.of("Asia/Seoul");
    private static final int MAX_RANGE_DAYS = 400;

    private final ContentStatsMapper contentStatsMapper;

    @Transactional(readOnly = true)
    public AdminContentStatsOverviewResponse overview(LocalDate from, LocalDate to) {
        DateRange range = normalizeRange(from, to);
        List<AdminStatsDailyCountResponse> createdDaily = fillMissingDaysWithZero(
                range.from(), range.to(), AdminStatsDailyCountResponse.fromList(contentStatsMapper.selectContentsCreatedDaily(range.from(), range.to())));
        List<AdminStatsDailyCountResponse> publishedDaily = fillMissingDaysWithZero(
                range.from(), range.to(), AdminStatsDailyCountResponse.fromList(contentStatsMapper.selectContentsPublishedDaily(range.from(), range.to())));
        List<AdminStatsLabelCountResponse> statusDistribution = Objects.requireNonNullElse(
                AdminStatsLabelCountResponse.fromList(contentStatsMapper.selectContentStatusDistribution(range.from(), range.to())), List.of());
        List<AdminStatsLabelCountResponse> workflowStatusDistribution = Objects.requireNonNullElse(
                AdminStatsLabelCountResponse.fromList(contentStatsMapper.selectWorkflowStatusDistribution(range.from(), range.to())), List.of());

        return new AdminContentStatsOverviewResponse(
                contentStatsMapper.countContentsCreatedBetween(range.from(), range.to()),
                contentStatsMapper.countContentsPublishedBetween(range.from(), range.to()),
                contentStatsMapper.countPendingContentsCreatedBetween(range.from(), range.to()),
                contentStatsMapper.countRejectedContentsCreatedBetween(range.from(), range.to()),
                createdDaily,
                publishedDaily,
                statusDistribution,
                workflowStatusDistribution,
                Objects.requireNonNullElse(AdminContentTypeStatsResponse.fromList(contentStatsMapper.selectContentTypeRows(range.from(), range.to())), List.of()),
                Objects.requireNonNullElse(AdminContentTaxonomyHierarchyResponse.fromList(contentStatsMapper.selectTaxonomyHierarchyRows(range.from(), range.to())), List.of()));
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
