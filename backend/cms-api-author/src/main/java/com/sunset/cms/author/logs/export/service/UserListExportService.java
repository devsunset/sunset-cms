package com.sunset.cms.author.logs.export.service;

import com.sunset.cms.author.logs.export.config.CmsExportProperties;
import com.sunset.cms.author.logs.export.dto.request.UserListExportRequest;
import com.sunset.cms.author.logs.export.model.ExportDownloadMode;
import com.sunset.cms.author.logs.export.model.ExportFileFormat;
import com.sunset.cms.author.logs.export.model.ExportType;
import com.sunset.cms.author.logs.export.support.ExportDownloadLogRecorder;
import com.sunset.cms.author.logs.export.support.ExportPageModeSupport;
import com.sunset.cms.author.logs.export.util.ExportResponseWriter;
import com.sunset.cms.author.logs.export.util.UserListSheetWriter;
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
                    body.getMode().name(),
                    body.getReason(),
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
        if (body.getMode() == ExportDownloadMode.FILTERED_ALL) {
            ExportPageModeSupport.requireWithinMaxRows(totalMatching, exportProperties.getMaxRows());
            query.setOffset(0);
            int limit = ExportPageModeSupport.limitForFilteredAll(totalMatching);
            query.setLimit(limit);
            List<AdminUserListItemResponse> rows = cmsUserAdminMapper.selectList(query);
            return new UserExportRows(rows, rows.size(), null, null);
        }
        ExportPageModeSupport.NormalizedPageSize n =
                ExportPageModeSupport.normalizePageAndSize(body.getPage(), body.getPageSize());
        query.setOffset(n.offset());
        query.setLimit(n.size());
        List<AdminUserListItemResponse> rows = cmsUserAdminMapper.selectList(query);
        return new UserExportRows(rows, rows.size(), n.page(), n.size());
    }

    private static void validatePageMode(UserListExportRequest body) {
        CommonUtil.validatePageMode(
                body.getMode() == ExportDownloadMode.PAGE, body.getPage(), body.getPageSize());
    }

    private static UserPrincipal requirePrincipal(Authentication authentication) {
        return AuthUtil.requirePrincipal(authentication, UserPrincipal.class);
    }

    private static CmsUserParams buildQuery(UserListExportRequest req) {
        CmsUserParams q = new CmsUserParams();
        q.setUserIdExact(CommonUtil.blankToNull(req.getUserIdExact()));
        q.setUserIdContains(CommonUtil.blankToNull(req.getUserId()));
        q.setEmailContains(CommonUtil.blankToNull(req.getEmail()));
        q.setAccountStatus(CommonUtil.blankToNull(req.getAccountStatus()));
        q.setRoleNameContains(CommonUtil.blankToNull(req.getRoleName()));
        q.setUsernameContains(CommonUtil.blankToNull(req.getUsername()));
        q.setDepartmentId(req.getDepartmentId());
        q.setPhoneContains(CommonUtil.blankToNull(req.getPhone()));
        q.setCreatedFrom(req.getCreatedFrom());
        q.setCreatedTo(req.getCreatedTo());
        q.setLastLoginFrom(req.getLastLoginFrom());
        q.setLastLoginTo(req.getLastLoginTo());
        q.setValidPeriodFrom(req.getValidPeriodFrom());
        q.setValidPeriodTo(req.getValidPeriodTo());
        return q;
    }
}
