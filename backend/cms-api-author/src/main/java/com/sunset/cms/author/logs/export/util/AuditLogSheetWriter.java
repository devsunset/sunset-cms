package com.sunset.cms.author.logs.export.util;

import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.infra.audit.AuditLog;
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
 * AuditLogSheetWriter 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class AuditLogSheetWriter {

    private static final int MAX_TRACE_CELL = 8000;
    private static final int MAX_REQUEST_RESPONSE_CELL = 16000;

    private static final String[] HEADERS = {
        "NO",
        "사용자ID",
        "사용자명",
        "역할",
        "작업 유형",
        "리소스 유형",
        "리소스 ID",
        "리소스 슬러그",
        "요청 URI",
        "HTTP 메서드",
        "클라이언트 IP",
        "User-Agent",
        "성공 여부",
        "응답 코드",
        "에러 코드",
        "에러 메시지",
        "요청/응답",
        "스택 추적",
        "추적 ID",
        "소요(ms)",
        "기록 시각",
        "수정 시각"
    };

    private AuditLogSheetWriter() {}

    public static void writeXlsx(List<AuditLog> rows, OutputStream out) throws IOException {
        try (SXSSFWorkbook wb = new SXSSFWorkbook(100)) {
            Sheet sheet = wb.createSheet("audit_logs");
            Row header = sheet.createRow(0);
            for (int c = 0; c < HEADERS.length; c++) {
                header.createCell(c).setCellValue(HEADERS[c]);
            }
            int r = 1;
            for (AuditLog log : rows) {
                Row row = sheet.createRow(r++);
                fillRow(row, log);
            }
            wb.write(out);
            wb.dispose();
        }
    }

    public static void writeCsv(List<AuditLog> rows, OutputStream out) throws IOException {
        out.write(0xEF);
        out.write(0xBB);
        out.write(0xBF);
        try (Writer w = new OutputStreamWriter(out, StandardCharsets.UTF_8)) {
            w.write(String.join(",", CommonUtil.csvEscapeCells(HEADERS)));
            w.write('\n');
            for (AuditLog log : rows) {
                w.write(String.join(",", CommonUtil.csvEscapeCells(toCells(log))));
                w.write('\n');
            }
        }
    }

    private static void fillRow(Row row, AuditLog log) {
        String[] cells = toCells(log);
        for (int c = 0; c < cells.length; c++) {
            row.createCell(c).setCellValue(cells[c]);
        }
    }

    private static String[] toCells(AuditLog log) {
        return new String[] {
            CommonUtil.nullToEmpty(log.getListNo()),
            CommonUtil.nullToEmpty(log.getUsername()),
            CommonUtil.nullToEmpty(log.getCmsUsername()),
            CommonUtil.nullToEmpty(log.getRoleDisplayLabel()),
            CommonUtil.nullToEmpty(log.getActionType()),
            CommonUtil.nullToEmpty(log.getResourceType()),
            CommonUtil.nullToEmpty(log.getResourceId()),
            CommonUtil.nullToEmpty(log.getResourceSlug()),
            CommonUtil.nullToEmpty(log.getRequestUri()),
            CommonUtil.nullToEmpty(log.getHttpMethod()),
            CommonUtil.nullToEmpty(log.getClientIp()),
            CommonUtil.nullToEmpty(log.getUserAgent()),
            log.isSuccess() ? "true" : "false",
            CommonUtil.nullToEmpty(log.getResponseStatus()),
            CommonUtil.nullToEmpty(log.getErrorCode()),
            CommonUtil.nullToEmpty(log.getErrorMessage()),
            CommonUtil.truncateUtf16ToEmpty(formatRequestResponse(log), MAX_REQUEST_RESPONSE_CELL),
            CommonUtil.truncateUtf16ToEmpty(log.getStackTrace(), MAX_TRACE_CELL),
            CommonUtil.nullToEmpty(log.getTraceId()),
            CommonUtil.nullToEmpty(log.getElapsedMs()),
            ExportGridDateTimeFormatter.formatOrDash(log.getCreatedAt()),
            ExportGridDateTimeFormatter.formatOrDash(log.getUpdatedAt())
        };
    }

    private static String formatRequestResponse(AuditLog log) {
        String req = log.getRequestSnapshot();
        String res = log.getResponseSnapshot();
        boolean reqBlank = req == null || req.isBlank();
        boolean resBlank = res == null || res.isBlank();
        if (reqBlank && resBlank) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        if (!reqBlank) {
            sb.append("request: ").append(req);
        }
        if (!resBlank) {
            if (!sb.isEmpty()) {
                sb.append('\n');
            }
            sb.append("response: ").append(res);
        }
        return sb.toString();
    }
}
