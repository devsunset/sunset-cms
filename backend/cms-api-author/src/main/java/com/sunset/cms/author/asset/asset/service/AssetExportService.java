package com.sunset.cms.author.asset.asset.service;

import com.sunset.cms.author.asset.asset.service.support.AssetListMode;
import com.sunset.cms.author.asset.asset.dto.request.AssetListInternalRequest;
import com.sunset.cms.author.asset.asset.dto.request.AssetListFilterRequest;
import com.sunset.cms.author.asset.asset.dto.response.AssetResponse;
import com.sunset.cms.author.asset.asset.mapper.AssetMapper;
import com.sunset.cms.author.asset.asset.service.support.AssetListInternalRequestFactory;
import com.sunset.cms.author.asset.asset.service.support.AssetTenantContext;
import com.sunset.cms.author.asset.asset.service.support.AssetTenantResolver;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.List;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.streaming.SXSSFWorkbook;
import org.springframework.http.HttpHeaders;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import lombok.RequiredArgsConstructor;
import com.sunset.cms.author.asset.asset.service.support.AssetSupport;

/**
 * 자산 목록 XLSX 내보내기.
 */
@Service
@RequiredArgsConstructor
public class AssetExportService {

    private final AssetMapper assetMapper;
    private final AssetTenantResolver assetTenantResolver;

    /**
     * 필터와 동일 조건의 자산을 XLSX 로 스트리밍합니다. 행 수 상한({@value #AssetSupport.MAX_EXPORT_ROWS})을 초과하면 예외입니다.
     */
    @Transactional(readOnly = true)
    public void exportXlsx(
            AssetListFilterRequest filter, Authentication authentication, HttpServletResponse response)
            throws IOException {
        AssetTenantContext tenant = assetTenantResolver.resolveTenant(filter.groupCode(), authentication);
        // export는 현재 API 표면에서 업로드일(from/to)을 받지 않으므로 year/month/day만 반영한다.
        AssetListInternalRequest listFilter = AssetListInternalRequestFactory.build(tenant, filter, AssetListMode.EXPORT);
        long total = assetMapper.countAssets(listFilter);
        if (total > AssetSupport.MAX_EXPORT_ROWS) {
            throw new BusinessException(ErrorCode.EXPORT_ROW_LIMIT_EXCEEDED);
        }

        String ts = CommonUtil.EXPORT_FILE_TIMESTAMP_UTC.format(OffsetDateTime.now(ZoneOffset.UTC));
        String filename = "assets-" + ts + ".xlsx";

        response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
        response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");

        try (SXSSFWorkbook wb = new SXSSFWorkbook(100)) {
            Sheet sheet = wb.createSheet("assets");
            int nextRow = writeExportHeaderRow(sheet.createRow(0));
            for (int offset = 0; offset < total; offset += AssetSupport.EXPORT_CHUNK_SIZE) {
                int limit = (int) Math.min(AssetSupport.EXPORT_CHUNK_SIZE, total - offset);
                List<AssetResponse> items = AssetResponse.fromList(assetMapper.selectAssets(listFilter, offset, limit));
                nextRow = appendExportDataRows(sheet, nextRow, items);
            }

            wb.write(response.getOutputStream());
            response.flushBuffer();
        }
    }

    private static int writeExportHeaderRow(Row header) {
        String[] labels = {
            "ID",
            "GROUP_CODE",
            "FILE_KEY",
            "ORIGINAL_NAME",
            "TITLE",
            "DESCRIPTION",
            "MIME_TYPE",
            AssetSupport.SORT_FILE_SIZE,
            "WIDTH",
            "HEIGHT",
            "TAGS",
            "ALT_TEXT",
            "CHECKSUM_SHA256",
            "TECHNICAL_METADATA",
            "METADATA_UPDATED_AT",
            "CREATOR_TOOL",
            "APPROVAL_STATUS",
            "PROCESSING_STATE",
            "LAST_MODIFIED_BY",
            "CUSTOM_METADATA",
            "UPLOADED_BY",
            AssetSupport.SORT_UPLOADED_DATE,
            AssetSupport.SORT_CREATED_AT,
            "UPDATED_AT",
        };
        for (int i = 0; i < labels.length; i++) {
            header.createCell(i).setCellValue(labels[i]);
        }
        return 1;
    }

    private static int appendExportDataRows(Sheet sheet, int startRow, List<AssetResponse> items) {
        int r = startRow;
        for (AssetResponse a : items) {
            fillExportDataRow(sheet.createRow(r++), a);
        }
        return r;
    }

    private static void fillExportDataRow(Row row, AssetResponse a) {
        int cc = 0;
        row.createCell(cc++).setCellValue(AssetSupport.str(a.id()));
        row.createCell(cc++).setCellValue(AssetSupport.nvl(a.groupCode()));
        row.createCell(cc++).setCellValue(AssetSupport.nvl(a.fileKey()));
        row.createCell(cc++).setCellValue(AssetSupport.nvl(a.originalName()));
        row.createCell(cc++).setCellValue(AssetSupport.nvl(a.title()));
        row.createCell(cc++).setCellValue(AssetSupport.nvl(a.description()));
        row.createCell(cc++).setCellValue(AssetSupport.nvl(a.mimeType()));
        row.createCell(cc++).setCellValue(a.fileSize() == null ? "" : String.valueOf(a.fileSize()));
        row.createCell(cc++).setCellValue(a.width() == null ? "" : String.valueOf(a.width()));
        row.createCell(cc++).setCellValue(a.height() == null ? "" : String.valueOf(a.height()));
        row.createCell(cc++).setCellValue(AssetSupport.tagsToCsv(a.tags()));
        row.createCell(cc++).setCellValue(AssetSupport.nvl(a.altText()));
        row.createCell(cc++).setCellValue(AssetSupport.nvl(a.checksumSha256()));
        row.createCell(cc++).setCellValue(AssetSupport.jsonMap(a.technicalMetadata()));
        row.createCell(cc++).setCellValue(
                a.metadataUpdatedAt() == null ? "" : a.metadataUpdatedAt().toString());
        row.createCell(cc++).setCellValue(AssetSupport.nvl(a.creatorTool()));
        row.createCell(cc++).setCellValue(AssetSupport.nvl(a.approvalStatus()));
        row.createCell(cc++).setCellValue(AssetSupport.nvl(a.processingState()));
        row.createCell(cc++).setCellValue(a.lastModifiedBy() == null ? "" : String.valueOf(a.lastModifiedBy()));
        row.createCell(cc++).setCellValue(AssetSupport.jsonMap(a.customMetadata()));
        row.createCell(cc++).setCellValue(a.uploadedBy() == null ? "" : String.valueOf(a.uploadedBy()));
        row.createCell(cc++).setCellValue(a.uploadedDate() == null ? "" : a.uploadedDate().toString());
        row.createCell(cc++).setCellValue(a.createdAt() == null ? "" : a.createdAt().toString());
        row.createCell(cc).setCellValue(a.updatedAt() == null ? "" : a.updatedAt().toString());
    }
}
