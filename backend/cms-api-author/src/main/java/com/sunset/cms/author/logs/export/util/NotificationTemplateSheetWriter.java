package com.sunset.cms.author.logs.export.util;

import com.sunset.cms.author.system.templates.dto.entity.NotificationTemplateEntity;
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
 * NotificationTemplateSheetWriter 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class NotificationTemplateSheetWriter {

    private static final String[] HEADERS = {
        "No",
        "템플릿 코드",
        "템플릿 명",
        "제목 템플릿",
        "본문 템플릿",
        "메일 제목 템플릿",
        "메일 본문 템플릿",
        "생성자",
        "생성시간",
        "수정자",
        "수정시간"
    };

    private NotificationTemplateSheetWriter() {}

    public static void writeXlsx(List<NotificationTemplateEntity> rows, OutputStream out) throws IOException {
        try (SXSSFWorkbook wb = new SXSSFWorkbook(100)) {
            Sheet sheet = wb.createSheet("notification-templates");
            Row header = sheet.createRow(0);
            for (int c = 0; c < HEADERS.length; c++) {
                header.createCell(c).setCellValue(HEADERS[c]);
            }
            int r = 1;
            for (NotificationTemplateEntity t : rows) {
                Row row = sheet.createRow(r++);
                fillRow(row, t);
            }
            wb.write(out);
            wb.dispose();
        }
    }

    public static void writeCsv(List<NotificationTemplateEntity> rows, OutputStream out) throws IOException {
        out.write(0xEF);
        out.write(0xBB);
        out.write(0xBF);
        try (Writer w = new OutputStreamWriter(out, StandardCharsets.UTF_8)) {
            w.write(String.join(",", CommonUtil.csvEscapeCells(HEADERS)));
            w.write('\n');
            for (NotificationTemplateEntity t : rows) {
                w.write(String.join(",", CommonUtil.csvEscapeCells(toCells(t))));
                w.write('\n');
            }
        }
    }

    private static void fillRow(Row row, NotificationTemplateEntity t) {
        String[] cells = toCells(t);
        for (int c = 0; c < cells.length; c++) {
            row.createCell(c).setCellValue(cells[c]);
        }
    }

    private static String[] toCells(NotificationTemplateEntity t) {
        return new String[] {
            CommonUtil.nullToEmpty(t.getListNo()),
            CommonUtil.nullToEmpty(t.getTemplateCode()),
            CommonUtil.nullToEmpty(t.getTemplateName()),
            CommonUtil.nullToEmpty(t.getTitleTpl()),
            CommonUtil.nullToEmpty(t.getBodyTpl()),
            CommonUtil.nullToEmpty(t.getEmailTitleTpl()),
            CommonUtil.nullToEmpty(t.getEmailBodyTpl()),
            CommonUtil.nullToEmpty(t.getCreatedBy()),
            ExportGridDateTimeFormatter.formatOrDash(t.getCreatedAt()),
            CommonUtil.nullToEmpty(t.getUpdatedBy()),
            ExportGridDateTimeFormatter.formatOrDash(t.getUpdatedAt())
        };
    }
}
