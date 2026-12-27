package com.sunset.cms.author.logs.export.util;

import com.sunset.cms.author.notification.dto.row.NotificationInboxRow;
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
 * InboxListSheetWriter 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class InboxListSheetWriter {

    private static final String[] HEADERS_SENT = {"No", "구분", "상태", "제목", "내용", "수신자", "수신시간"};
    private static final String[] HEADERS_RECEIVED = {"No", "구분", "상태", "제목", "내용", "발신자", "발신시간"};

    private InboxListSheetWriter() {}

    public static void writeXlsx(List<NotificationInboxRow> rows, OutputStream out, boolean sentBox) throws IOException {
        try (SXSSFWorkbook wb = new SXSSFWorkbook(100)) {
            Sheet sheet = wb.createSheet("inbox");
            String[] headers = sentBox ? HEADERS_SENT : HEADERS_RECEIVED;
            Row header = sheet.createRow(0);
            for (int c = 0; c < headers.length; c++) {
                header.createCell(c).setCellValue(headers[c]);
            }
            int r = 1;
            for (NotificationInboxRow row : rows) {
                Row dataRow = sheet.createRow(r++);
                fillRow(dataRow, row, sentBox);
            }
            wb.write(out);
            wb.dispose();
        }
    }

    public static void writeCsv(List<NotificationInboxRow> rows, OutputStream out, boolean sentBox) throws IOException {
        out.write(0xEF);
        out.write(0xBB);
        out.write(0xBF);
        String[] headers = sentBox ? HEADERS_SENT : HEADERS_RECEIVED;
        try (Writer w = new OutputStreamWriter(out, StandardCharsets.UTF_8)) {
            w.write(String.join(",", CommonUtil.csvEscapeCells(headers)));
            w.write('\n');
            for (NotificationInboxRow row : rows) {
                w.write(String.join(",", CommonUtil.csvEscapeCells(toCells(row, sentBox))));
                w.write('\n');
            }
        }
    }

    private static void fillRow(Row row, NotificationInboxRow n, boolean sentBox) {
        String[] cells = toCells(n, sentBox);
        for (int c = 0; c < cells.length; c++) {
            row.createCell(c).setCellValue(cells[c]);
        }
    }

    private static String[] toCells(NotificationInboxRow n, boolean sentBox) {
        if (sentBox) {
            return new String[] {
                CommonUtil.nullToEmpty(n.getListNo()),
                CommonUtil.nullToEmpty(n.getBoxDisplayLabel()),
                CommonUtil.nullToEmpty(n.getStatusDisplayLabel()),
                CommonUtil.nullToEmpty(n.getTitle()),
                CommonUtil.nullToEmpty(n.getBody()),
                CommonUtil.nullToEmpty(n.getReceiverSummary()),
                ExportGridDateTimeFormatter.formatOrDash(n.getDeliveredAt())
            };
        }
        return new String[] {
            CommonUtil.nullToEmpty(n.getListNo()),
            CommonUtil.nullToEmpty(n.getBoxDisplayLabel()),
            CommonUtil.nullToEmpty(n.getStatusDisplayLabel()),
            CommonUtil.nullToEmpty(n.getTitle()),
            CommonUtil.nullToEmpty(n.getBody()),
            CommonUtil.nullToEmpty(n.getSenderUsername()),
            ExportGridDateTimeFormatter.formatOrDash(n.getCreatedAt())
        };
    }

}
