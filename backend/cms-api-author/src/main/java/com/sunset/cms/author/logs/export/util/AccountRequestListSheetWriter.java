package com.sunset.cms.author.logs.export.util;

import com.sunset.cms.author.system.request.dto.response.AccountRequestListItemResponse;
import com.sunset.cms.common.util.CommonUtil;
import com.sunset.cms.common.util.PiiDisplayMaskUtil;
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
 * AccountRequestListSheetWriter 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class AccountRequestListSheetWriter {

    private static final String[] HEADERS = {
        "No",
        "ID",
        "상태",
        "사용자 ID",
        "사용자명",
        "이메일",
        "신청일시",
        "처리일시",
        "처리자"
    };

    private AccountRequestListSheetWriter() {}

    public static void writeXlsx(List<AccountRequestListItemResponse> rows, OutputStream out, long startNo)
            throws IOException {
        try (SXSSFWorkbook wb = new SXSSFWorkbook(100)) {
            Sheet sheet = wb.createSheet("account_requests");
            Row header = sheet.createRow(0);
            for (int c = 0; c < HEADERS.length; c++) {
                header.createCell(c).setCellValue(HEADERS[c]);
            }

            long no = Math.max(1, startNo);
            int r = 1;
            for (AccountRequestListItemResponse row : rows) {
                Row excelRow = sheet.createRow(r++);
                fillRow(excelRow, row, no++);
            }

            wb.write(out);
            wb.dispose();
        }
    }

    public static void writeCsv(List<AccountRequestListItemResponse> rows, OutputStream out, long startNo)
            throws IOException {
        out.write(0xEF);
        out.write(0xBB);
        out.write(0xBF);

        try (Writer w = new OutputStreamWriter(out, StandardCharsets.UTF_8)) {
            w.write(String.join(",", CommonUtil.csvEscapeCells(HEADERS)));
            w.write('\n');

            long no = Math.max(1, startNo);
            for (AccountRequestListItemResponse row : rows) {
                w.write(String.join(",", CommonUtil.csvEscapeCells(toCells(row, no++))));
                w.write('\n');
            }
        }
    }

    private static void fillRow(Row row, AccountRequestListItemResponse r, long no) {
        String[] cells = toCells(r, no);
        for (int c = 0; c < cells.length; c++) {
            row.createCell(c).setCellValue(cells[c]);
        }
    }

    private static String[] toCells(AccountRequestListItemResponse r, long no) {
        return new String[] {
            String.valueOf(no),
            CommonUtil.nullToEmpty(r.getId()),
            CommonUtil.nullToEmpty(r.getStatusDisplayLabel()),
            CommonUtil.nullToEmpty(r.getRequestedUserid()),
            CommonUtil.nullToEmpty(r.getUsername()),
            PiiDisplayMaskUtil.maskEmailForExport(r.getEmail()),
            ExportGridDateTimeFormatter.formatOrDash(r.getCreatedAt()),
            ExportGridDateTimeFormatter.formatOrDash(r.getProcessedAt()),
            CommonUtil.nullToEmpty(r.getProcessedByUserid())
        };
    }

}

