package com.sunset.cms.author.log.export.service;

import com.sunset.cms.author.log.export.dto.request.ExportDownloadLogInternalRequest;
import com.sunset.cms.author.log.export.dto.request.ExportDownloadLogListInternalRequest;
import com.sunset.cms.author.log.export.dto.response.ExportDownloadLogItemResponse;
import com.sunset.cms.author.log.export.mapper.ExportDownloadLogMapper;
import com.sunset.cms.common.dto.response.SearchResultResponse;
import com.sunset.cms.common.util.CommonUtil;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ExportDownloadLogQueryService {

    private static final int MAX_SIZE = 100;

    private final ExportDownloadLogMapper exportDownloadLogMapper;

    @Transactional(readOnly = true)
    public SearchResultResponse<ExportDownloadLogItemResponse> list(ExportDownloadLogListInternalRequest raw) {
        ExportDownloadLogListInternalRequest q =
                raw != null
                        ? raw
                        : new ExportDownloadLogListInternalRequest(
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

        ExportDownloadLogInternalRequest p = new ExportDownloadLogInternalRequest(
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
        return SearchResultResponse.of(total, page, size, items == null ? List.of() : items);
    }
}

