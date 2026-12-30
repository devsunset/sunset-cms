package com.sunset.cms.worker.processing.citation;

import com.sunset.cms.worker.processing.citation.mapper.GeoCitationWorkerMapper;
import com.sunset.cms.worker.processing.citation.dto.response.ActiveQueryInternalResponse;
import com.sunset.cms.worker.processing.citation.provider.GeoCitationCheckProvider;
import java.util.List;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

/**
 * GEO 인용 추적 주기 처리기.
 *
 * <p>활성 질의를 순회하되, 제공자가 설정·구현되지 않은 엔진은 기록을
 * 만들지 않고 로그만 남긴다(가짜 데이터 금지). 자동 확인이 가능한
 * 제공자가 연결되면 결과를 cms_geo_citation_record(source=PROVIDER)에
 * 적재한다. 질의 1건 실패가 전체 순회를 막지 않는다.</p>
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class GeoCitationProcessor {

    private final GeoCitationWorkerMapper mapper;
    private final GeoCitationCheckProvider provider;

    /** 순회 결과 요약(테스트·로그용). */
    public record Summary(int activeQueries, int recorded, int skipped, int failed) {
    }

    public Summary processActiveQueries() {
        List<ActiveQueryInternalResponse> queries = mapper.selectActiveQueries();
        if (queries == null || queries.isEmpty()) {
            log.info("[GEO-CITATION] active queries=0, nothing to check");
            return new Summary(0, 0, 0, 0);
        }
        int recorded = 0;
        int skipped = 0;
        int failed = 0;
        for (ActiveQueryInternalResponse query : queries) {
            if (!provider.isConfigured(query.engine()) || !provider.supportsAutoCheck(query.engine())) {
                skipped++;
                continue;
            }
            try {
                GeoCitationCheckProvider.CitationCheckResult result = provider.check(query.engine(), query.queryText(), query.contentId());
                mapper.insertCitationRecord(
                        query.id(), query.engine(), query.queryText(), query.contentId(),
                        result.cited(), result.citedUrl(), result.checkedAt(), result.note());
                recorded++;
            } catch (RuntimeException e) {
                failed++;
                log.warn("[GEO-CITATION] check failed: queryId={}, engine={}, error={}",
                        query.id(), query.engine(), e.getClass().getSimpleName());
            }
        }
        if (skipped > 0 && recorded == 0) {
            log.info("[GEO-CITATION] provider not configured/implemented; "
                    + "manual mode, no records written. active={}, skipped={}",
                    queries.size(), skipped);
        } else {
            log.info("[GEO-CITATION] done. active={}, recorded={}, skipped={}, failed={}",
                    queries.size(), recorded, skipped, failed);
        }
        return new Summary(queries.size(), recorded, skipped, failed);
    }
}
