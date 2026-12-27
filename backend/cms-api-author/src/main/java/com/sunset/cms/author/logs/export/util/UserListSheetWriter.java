package com.sunset.cms.author.logs.export.util;

import com.sunset.cms.author.system.user.dto.response.AdminUserListItemResponse;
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
 * UserListSheetWriter 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class UserListSheetWriter {

    private static final String[] HEADERS = {
        "No",
        "사용자ID",
        "사용자명",
        "이메일",
        "계정 상태",
        "역할명",
        "부서코드",
        "부서명",
        "전화번호",
        "마지막 로그인",
        "계정 유효 시작",
        "계정 유효 종료",
        "생성 시각",
        "수정 시각"
    };

    private UserListSheetWriter() {}

    public static void writeXlsx(List<AdminUserListItemResponse> rows, OutputStream out) throws IOException {
        try (SXSSFWorkbook wb = new SXSSFWorkbook(100)) {
            Sheet sheet = wb.createSheet("users");
            Row header = sheet.createRow(0);
            for (int c = 0; c < HEADERS.length; c++) {
                header.createCell(c).setCellValue(HEADERS[c]);
            }
            int r = 1;
            for (AdminUserListItemResponse u : rows) {
                Row row = sheet.createRow(r++);
                fillRow(row, u);
            }
            wb.write(out);
            wb.dispose();
        }
    }

    public static void writeCsv(List<AdminUserListItemResponse> rows, OutputStream out) throws IOException {
        out.write(0xEF);
        out.write(0xBB);
        out.write(0xBF);
        try (Writer w = new OutputStreamWriter(out, StandardCharsets.UTF_8)) {
            w.write(String.join(",", CommonUtil.csvEscapeCells(HEADERS)));
            w.write('\n');
            for (AdminUserListItemResponse u : rows) {
                w.write(String.join(",", CommonUtil.csvEscapeCells(toCells(u))));
                w.write('\n');
            }
        }
    }

    private static void fillRow(Row row, AdminUserListItemResponse u) {
        String[] cells = toCells(u);
        for (int c = 0; c < cells.length; c++) {
            row.createCell(c).setCellValue(cells[c]);
        }
    }

    private static String[] toCells(AdminUserListItemResponse u) {
        return new String[] {
            CommonUtil.nullToEmpty(u.getListNo()),
            CommonUtil.nullToEmpty(u.getUserId()),
            CommonUtil.nullToEmpty(u.getUsername()),
            PiiDisplayMaskUtil.maskEmailForExport(u.getEmail()),
            CommonUtil.nullToEmpty(u.getAccountStatus()),
            CommonUtil.nullToEmpty(u.getRoleName()),
            CommonUtil.nullToEmpty(u.getDepartmentCode()),
            CommonUtil.nullToEmpty(u.getDepartmentName()),
            PiiDisplayMaskUtil.maskPhoneForExport(u.getPhone()),
            ExportGridDateTimeFormatter.formatOrDash(u.getLastLoginAt()),
            ExportGridDateTimeFormatter.formatOrDash(u.getValidFrom()),
            ExportGridDateTimeFormatter.formatOrDash(u.getValidUntil()),
            ExportGridDateTimeFormatter.formatOrDash(u.getCreatedAt()),
            ExportGridDateTimeFormatter.formatOrDash(u.getUpdatedAt())
        };
    }
}
