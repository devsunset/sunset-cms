package com.sunset.cms.worker.processing.contenthitrollup.service;

import com.sunset.cms.worker.processing.contenthitrollup.mapper.ContentHitRollupMapper;
import java.time.LocalDate;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 조회수 요약(hour/referrer) 재계산 트랜잭션 서비스.
 */
@Service
@RequiredArgsConstructor
/**
 * ContentHitRollupTransactionService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class ContentHitRollupTransactionService {

    private final ContentHitRollupMapper contentHitRollupMapper;
    private final JdbcTemplate jdbcTemplate;

    @Transactional
    public int rebuildHourSummaryForDates(List<LocalDate> dates) {
        if (dates == null || dates.isEmpty()) {
            return 0;
        }
        return contentHitRollupMapper.rebuildHourSummaryForDates(dates);
    }

    @Transactional
    public int rebuildReferrerSummaryForDates(List<LocalDate> dates, int topN) {
        if (dates == null || dates.isEmpty()) {
            return 0;
        }
        int safeTopN = Math.max(topN, 1);
        return contentHitRollupMapper.rebuildReferrerSummaryForDates(dates, safeTopN);
    }

    @Transactional
    public int rebuildUserAgentSummaryForDates(List<LocalDate> dates, int topN) {
        if (dates == null || dates.isEmpty()) {
            return 0;
        }
        int safeTopN = Math.max(topN, 1);
        return contentHitRollupMapper.rebuildUserAgentSummaryForDates(dates, safeTopN);
    }

    @Transactional(readOnly = true)
    public boolean isRollupSchemaCompatible() {
        Integer uaTable = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.tables "
                        + "WHERE table_schema = 'public' AND table_name = 'cms_content_hit_day_user_agent_summary'",
                Integer.class);
        Integer refHasContentId = jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM information_schema.columns "
                        + "WHERE table_schema = 'public' AND table_name = 'cms_content_hit_day_referrer_summary' "
                        + "AND column_name = 'content_id'",
                Integer.class);
        return (uaTable != null && uaTable > 0)
                && (refHasContentId != null && refHasContentId == 0);
    }
}
