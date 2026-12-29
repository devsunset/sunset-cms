package com.sunset.cms.author.stat.content.service;

import com.sunset.cms.author.stat.content.dto.response.ContentHitDailyStatResponse;
import com.sunset.cms.author.stat.content.mapper.ContentHitStatsMapper;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 발행 콘텐츠 공개 조회수(히트) 통계. 당일(UTC)은 raw, 그 이전은 summary 테이블.
 */
@Service
@RequiredArgsConstructor
/**
 * ContentHitStatsService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class ContentHitStatsService {

    private static final int MAX_RANGE_DAYS = 400;
    private static final ZoneId HIT_TIME_ZONE = ZoneId.of("Asia/Seoul");

    private final ContentHitStatsMapper contentHitStatsMapper;

    @Transactional(readOnly = true)
    public List<ContentHitDailyStatResponse> dailyTimeline(long contentId, LocalDate from, LocalDate to) {
        if (contentId <= 0L) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "contentId 가 유효하지 않습니다.");
        }
        if (from == null || to == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "from, to 가 필요합니다.");
        }
        if (to.isBefore(from)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "to는 from 이상이어야 합니다.");
        }
        LocalDate todayUtc = LocalDate.now(HIT_TIME_ZONE);
        LocalDate cappedTo = to.isAfter(todayUtc) ? todayUtc : to;
        if (from.isAfter(cappedTo)) {
            return List.of();
        }
        long spanDays = ChronoUnit.DAYS.between(from, cappedTo) + 1L;
        if (spanDays > MAX_RANGE_DAYS) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "조회 기간은 최대 " + MAX_RANGE_DAYS + "일까지 가능합니다.");
        }

        List<ContentHitDailyStatResponse> merged = new ArrayList<>();

        LocalDate pastEnd = cappedTo.isBefore(todayUtc) ? cappedTo : todayUtc.minusDays(1);
        if (!from.isAfter(pastEnd)) {
            LinkedHashMap<LocalDate, ContentHitDailyStatResponse> byDate = new LinkedHashMap<>();
            for (LocalDate d = from; !d.isAfter(pastEnd); d = d.plusDays(1)) {
                byDate.put(d, new ContentHitDailyStatResponse(d, 0L, "SUMMARY"));
            }
            for (ContentHitDailyStatResponse row : ContentHitDailyStatResponse.fromList(contentHitStatsMapper.selectDaySummaryBetween(contentId, from, pastEnd))) {
                byDate.put(
                        row.statDate(),
                        new ContentHitDailyStatResponse(row.statDate(), row.viewCount(), row.dataSource()));
            }
            merged.addAll(byDate.values());
        }

        if (!cappedTo.isBefore(todayUtc)) {
            Instant start = todayUtc.atStartOfDay(HIT_TIME_ZONE).toInstant();
            Instant end = todayUtc.plusDays(1).atStartOfDay(HIT_TIME_ZONE).toInstant();
            long todayCount = contentHitStatsMapper.countRawBetween(contentId, start, end);
            merged.add(new ContentHitDailyStatResponse(todayUtc, todayCount, "RAW"));
        }

        merged.sort(Comparator.comparing(ContentHitDailyStatResponse::statDate));
        return merged;
    }
}
