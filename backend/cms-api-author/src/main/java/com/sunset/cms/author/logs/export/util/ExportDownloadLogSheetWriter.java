package com.sunset.cms.author.logs.export.util;

import com.sunset.cms.author.logs.export.dto.response.ExportDownloadLogItemResponse;
import com.sunset.cms.common.util.CommonUtil;
import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.util.List;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.streaming.SXSSFWorkbook;

/**
 * ExportDownloadLogSheetWriter 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class ExportDownloadLogSheetWriter {

    private static final int MAX_SNAPSHOT_CELL = 8000;

    private static final String[] HEADERS = {
        "ID",
        "유형",
        "모드",
        "포맷",
        "건수",
        "임계값",
        "사용자ID",
        "역할",
        "성공",
        "소요(ms)",
        "실행 시각",
        "사유",
        "필터 스냅샷"
    };

    private ExportDownloadLogSheetWriter() {}

    public static void writeXlsx(List<ExportDownloadLogItemResponse> rows, OutputStream out) throws IOException {
        try (SXSSFWorkbook wb = new SXSSFWorkbook(100)) {
            Sheet sheet = wb.createSheet("export_download_logs");
            Row header = sheet.createRow(0);
            for (int c = 0; c < HEADERS.length; c++) {
                header.createCell(c).setCellValue(HEADERS[c]);
            }
            int r = 1;
            for (ExportDownloadLogItemResponse row : rows) {
                Row excelRow = sheet.createRow(r++);
                fillRow(excelRow, row);
            }
            wb.write(out);
            wb.dispose();
        }
    }

    public static void writeCsv(List<ExportDownloadLogItemResponse> rows, OutputStream out) throws IOException {
        out.write(0xEF);
        out.write(0xBB);
        out.write(0xBF);
        try (Writer w = new OutputStreamWriter(out, StandardCharsets.UTF_8)) {
            w.write(String.join(",", CommonUtil.csvEscapeCells(HEADERS)));
            w.write('\n');
            for (ExportDownloadLogItemResponse row : rows) {
                w.write(String.join(",", CommonUtil.csvEscapeCells(toCells(row))));
                w.write('\n');
            }
        }
    }

    private static void fillRow(Row row, ExportDownloadLogItemResponse dto) {
        String[] cells = toCells(dto);
        for (int c = 0; c < cells.length; c++) {
            row.createCell(c).setCellValue(cells[c]);
        }
    }

    private static String[] toCells(ExportDownloadLogItemResponse dto) {
        return new String[] {
            CommonUtil.nullToEmpty(dto.getId()),
            CommonUtil.nullToEmpty(dto.getExportTypeLabel()),
            CommonUtil.nullToEmpty(dto.getDownloadModeLabel()),
            CommonUtil.nullToEmpty(dto.getFileFormatLabel()),
            CommonUtil.nullToEmpty(dto.getRowCount()),
            CommonUtil.nullToEmpty(dto.getThresholdUsed()),
            CommonUtil.nullToEmpty(dto.getUsername()),
            CommonUtil.nullToEmpty(dto.getRoleDisplayLabel()),
            dto.isSuccess() ? "true" : "false",
            CommonUtil.nullToEmpty(dto.getDurationMs()),
            ExportGridDateTimeFormatter.formatOrDash(dto.getCreatedAt()),
            CommonUtil.nullToEmpty(dto.getReason()),
            truncateSnapshot(dto.getFilterSnapshotJson())
        };
    }

    private static String truncateSnapshot(String s) {
        if (s == null) {
            return "";
        }
        if (s.length() <= MAX_SNAPSHOT_CELL) {
            return s;
        }
        return s.substring(0, MAX_SNAPSHOT_CELL);
    }
}
