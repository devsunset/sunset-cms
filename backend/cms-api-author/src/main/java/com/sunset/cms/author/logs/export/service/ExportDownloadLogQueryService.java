package com.sunset.cms.author.logs.export.service;

import com.sunset.cms.author.logs.export.dto.params.ExportDownloadLogParams;
import com.sunset.cms.author.logs.export.dto.query.ExportDownloadLogListQuery;
import com.sunset.cms.author.logs.export.dto.response.ExportDownloadLogItemResponse;
import com.sunset.cms.author.logs.export.mapper.ExportDownloadLogMapper;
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
    public SearchResult<ExportDownloadLogItemResponse> list(ExportDownloadLogListQuery raw) {
        ExportDownloadLogListQuery q =
                raw != null
                        ? raw
                        : new ExportDownloadLogListQuery(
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

        ExportDownloadLogParams p = new ExportDownloadLogParams();
        p.setId(q.id());
        p.setExportType(CommonUtil.blankToNull(q.exportType()));
        p.setSuccess(q.success());
        p.setUserId(CommonUtil.blankToNull(q.userId()));
        p.setDownloadMode(CommonUtil.blankToNull(q.downloadMode()));
        p.setFileFormat(CommonUtil.blankToNull(q.fileFormat()));
        p.setRowCountEq(q.rowCountEq());
        p.setThresholdMin(q.thresholdMin());
        p.setThresholdMax(q.thresholdMax());
        p.setReasonContains(CommonUtil.blankToNull(q.reasonContains()));
        p.setUsernameContains(CommonUtil.blankToNull(q.usernameContains()));
        p.setRoleNameContains(CommonUtil.blankToNull(q.roleNameContains()));
        p.setFilterSnapshotContains(CommonUtil.blankToNull(q.filterSnapshotContains()));
        p.setCreatedFrom(q.from());
        p.setCreatedTo(q.to());
        p.setSortBy(CommonUtil.blankToNull(q.sortBy()));
        p.setSortDir(CommonUtil.blankToNull(q.sortDir()));
        p.setOffset(offset);
        p.setLimit(size);

        List<ExportDownloadLogItemResponse> items = exportDownloadLogMapper.selectList(p);
        long total = exportDownloadLogMapper.countByFilter(p);
        return SearchResult.of(total, page, size, items == null ? List.of() : items);
    }
}

