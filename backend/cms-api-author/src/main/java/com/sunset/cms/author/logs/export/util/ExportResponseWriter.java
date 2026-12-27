package com.sunset.cms.author.logs.export.util;

import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpHeaders;

/**
 * ExportResponseWriter 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class ExportResponseWriter {

    private ExportResponseWriter() {}

    public static void writeAttachment(
            HttpServletResponse response,
            boolean useCsv,
            String filename,
            ExportStreamWriter csvWriter,
            ExportStreamWriter xlsxWriter)
            throws IOException {
        if (useCsv) {
            response.setContentType("text/csv; charset=UTF-8");
            response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
            csvWriter.write(response.getOutputStream());
        } else {
            response.setContentType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            response.setHeader(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"");
            xlsxWriter.write(response.getOutputStream());
        }
        response.flushBuffer();
    }
}
