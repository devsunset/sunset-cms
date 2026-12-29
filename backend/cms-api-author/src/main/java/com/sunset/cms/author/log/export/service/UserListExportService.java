package com.sunset.cms.author.log.export.service;

import com.sunset.cms.author.log.export.config.CmsExportProperties;
import com.sunset.cms.author.log.export.dto.request.UserListExportRequest;
import com.sunset.cms.author.log.export.model.ExportDownloadMode;
import com.sunset.cms.author.log.export.model.ExportFileFormat;
import com.sunset.cms.author.log.export.model.ExportType;
import com.sunset.cms.author.log.export.support.ExportDownloadLogRecorder;
import com.sunset.cms.author.log.export.support.ExportPageModeSupport;
import com.sunset.cms.author.log.export.util.ExportResponseWriter;
import com.sunset.cms.author.log.export.util.UserListSheetWriter;
import com.sunset.cms.author.system.user.dto.response.AdminUserListItemResponse;
import com.sunset.cms.author.system.user.dto.params.CmsUserParams;
import com.sunset.cms.author.system.user.mapper.CmsUserAdminMapper;
import com.sunset.cms.common.util.AuthUtil;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.security.UserPrincipal;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

/**
 * 사용자 관리 목록 내보내기(XLSX/CSV) 및 이력 저장.
 */
@Service
@RequiredArgsConstructor
/**
 * UserListExportService 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public class UserListExportService {

    private final CmsUserAdminMapper cmsUserAdminMapper;
    private final ExportDownloadLogRecorder exportDownloadLogRecorder;
    private final CmsExportProperties exportProperties;

    public void export(
            UserListExportRequest body,
            HttpServletRequest request,
            HttpServletResponse response,
            Authentication authentication)
            throws IOException {
        validatePageMode(body);
        UserPrincipal principal = requirePrincipal(authentication);

        CmsUserParams query = buildQuery(body);
        long totalMatching = cmsUserAdminMapper.countByFilter(query);
        UserExportRows bundle = loadUserRows(body, query, totalMatching);

        boolean useCsv = bundle.rowCount() >= exportProperties.getRowThreshold();
        ExportFileFormat fileFormat = useCsv ? ExportFileFormat.CSV : ExportFileFormat.XLSX;

        String ts = CommonUtil.EXPORT_FILE_TIMESTAMP_UTC.format(OffsetDateTime.now(ZoneOffset.UTC));
        String filename = useCsv ? "users-" + ts + ".csv" : "users-" + ts + ".xlsx";

        long startMs = System.currentTimeMillis();
        String errMsg = null;
        try {
            ExportResponseWriter.writeAttachment(
                    response,
                    useCsv,
                    filename,
                    out -> UserListSheetWriter.writeCsv(bundle.rows(), out),
                    out -> UserListSheetWriter.writeXlsx(bundle.rows(), out));
        } catch (IOException | RuntimeException e) {
            errMsg =
                    CommonUtil.truncateOrDefault(
                            e.getMessage(),
                            CommonUtil.DEFAULT_MAX_MESSAGE_LEN,
                            CommonUtil.DEFAULT_EMPTY_MESSAGE);
            if (e instanceof IOException io) {
                throw io;
            }
            throw (RuntimeException) e;
        } finally {
            long durationMs = System.currentTimeMillis() - startMs;
            exportDownloadLogRecorder.recordInsert(
                    ExportType.USER_ADMIN,
                    body.mode().name(),
                    body.reason(),
                    fileFormat,
                    bundle.rowCount(),
                    exportProperties.getRowThreshold(),
                    body,
                    bundle.pageIndex(),
                    bundle.pageSize(),
                    principal,
                    request,
                    durationMs,
                    errMsg == null,
                    errMsg);
        }
    }

    private record UserExportRows(
            List<AdminUserListItemResponse> rows, long rowCount, Integer pageIndex, Integer pageSize) {}

    private UserExportRows loadUserRows(
            UserListExportRequest body, CmsUserParams query, long totalMatching) {
        if (body.mode() == ExportDownloadMode.FILTERED_ALL) {
            ExportPageModeSupport.requireWithinMaxRows(totalMatching, exportProperties.getMaxRows());
            int limit = ExportPageModeSupport.limitForFilteredAll(totalMatching);

            query = query.withPaging(0, limit);
            List<AdminUserListItemResponse> rows = AdminUserListItemResponse.fromList(cmsUserAdminMapper.selectList(query));
            return new UserExportRows(rows, rows.size(), null, null);
        }
        ExportPageModeSupport.NormalizedPageSize n =
                ExportPageModeSupport.normalizePageAndSize(body.page(), body.pageSize());
        query = query.withPaging(n.offset(), n.size());
        List<AdminUserListItemResponse> rows = AdminUserListItemResponse.fromList(cmsUserAdminMapper.selectList(query));
        return new UserExportRows(rows, rows.size(), n.page(), n.size());
    }

    private static void validatePageMode(UserListExportRequest body) {
        CommonUtil.validatePageMode(
                body.mode() == ExportDownloadMode.PAGE, body.page(), body.pageSize());
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(authentication, UserPrincipal.class);
    }

    private static CmsUserParams buildQuery(UserListExportRequest req) {
        CmsUserParams q = new CmsUserParams(
                CommonUtil.blankToNull(req.userIdExact()),
                CommonUtil.blankToNull(req.userId()),
                CommonUtil.blankToNull(req.email()),
                CommonUtil.blankToNull(req.accountStatus()),
                CommonUtil.blankToNull(req.roleName()),
                CommonUtil.blankToNull(req.username()),
                req.departmentId(),
                CommonUtil.blankToNull(req.phone()),
                req.createdFrom(),
                req.createdTo(),
                req.lastLoginFrom(),
                req.lastLoginTo(),
                req.validPeriodFrom(),
                req.validPeriodTo(),
                null,
                null,
                0,
                0);
        return q;
    }
}
