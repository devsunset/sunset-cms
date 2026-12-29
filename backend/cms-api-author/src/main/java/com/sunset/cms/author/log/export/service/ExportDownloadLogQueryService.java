package com.sunset.cms.author.log.export.service;

import com.sunset.cms.author.log.export.dto.params.ExportDownloadLogParams;
import com.sunset.cms.author.log.export.dto.params.ExportDownloadLogListParams;
import com.sunset.cms.author.log.export.dto.response.ExportDownloadLogItemResponse;
import com.sunset.cms.author.log.export.mapper.ExportDownloadLogMapper;
import com.sunset.cms.common.dto.response.SearchResult;
import com.sunset.cms.common.util.CommonUtil;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
/**
 * ExportDownloadLogQueryService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class ExportDownloadLogQueryService {

    private static final int MAX_SIZE = 100;

    private final ExportDownloadLogMapper exportDownloadLogMapper;

    @Transactional(readOnly = true)
    public SearchResult<ExportDownloadLogItemResponse> list(ExportDownloadLogListParams raw) {
        ExportDownloadLogListParams q =
                raw != null
                        ? raw
                        : new ExportDownloadLogListParams(
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                null,
                                0,
                                20);
        int page = CommonUtil.normalizePage(q.page());
        int size = CommonUtil.normalizePageSize(q.size(), MAX_SIZE, 20);
        int offset = page * size;

        ExportDownloadLogParams p = new ExportDownloadLogParams(
                q.id(),
                CommonUtil.blankToNull(q.exportType()),
                q.success(),
                CommonUtil.blankToNull(q.userId()),
                CommonUtil.blankToNull(q.downloadMode()),
                CommonUtil.blankToNull(q.fileFormat()),
                q.rowCountEq(),
                q.thresholdMin(),
                q.thresholdMax(),
                CommonUtil.blankToNull(q.reasonContains()),
                CommonUtil.blankToNull(q.usernameContains()),
                CommonUtil.blankToNull(q.roleNameContains()),
                CommonUtil.blankToNull(q.filterSnapshotContains()),
                q.from(),
                q.to(),
                CommonUtil.blankToNull(q.sortBy()),
                CommonUtil.blankToNull(q.sortDir()),
                offset,
                size);
        List<ExportDownloadLogItemResponse> items = ExportDownloadLogItemResponse.fromList(exportDownloadLogMapper.selectList(p));
        long total = exportDownloadLogMapper.countByFilter(p);
        return SearchResult.of(total, page, size, items == null ? List.of() : items);
    }
}

