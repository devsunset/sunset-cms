package com.sunset.cms.author.site.geo.citation;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * 인용 기록 CSV 파서(순수 함수). 헤더
 * {@code engine,queryText,contentId,cited,citedUrl,checkedAt,note}를
 * 이름 기준으로 읽어 열 순서가 달라도 동작하고, 따옴표 안 쉼표/줄바꿈을
 * 처리한다. 잘못된 행은 오류로 수집하고 나머지는 계속 가져온다.
 */
public final class CitationCsvParser {

    public static final Set<String> ENGINES =
            Set.of("CHATGPT", "PERPLEXITY", "GEMINI", "CLAUDE", "OTHER");
    private static final ZoneId SEOUL = ZoneId.of("Asia/Seoul");

    private CitationCsvParser() {
    }

    /** 파싱된 행 1건. */
    public record Row(
            int line,
            String engine,
            String queryText,
            Long contentId,
            boolean cited,
            String citedUrl,
            OffsetDateTime checkedAt,
            String note) {
    }

    /** 행 오류. line은 헤더를 1행으로 센 물리 행 번호다. */
    public record RowError(int line, String message) {
    }

    /** 파싱 결과. */
    public record Result(List<Row> rows, List<RowError> errors) {
    }

    public static Result parse(String csv) {
        List<Row> rows = new ArrayList<>();
        List<RowError> errors = new ArrayList<>();
        if (csv == null || csv.isBlank()) {
            errors.add(new RowError(1, "CSV 본문이 비어 있습니다."));
            return new Result(rows, errors);
        }
        List<List<String>> records = splitRecords(csv.replace("\uFEFF", ""));
        if (records.isEmpty()) {
            errors.add(new RowError(1, "CSV 본문이 비어 있습니다."));
            return new Result(rows, errors);
        }
        Map<String, Integer> header = new HashMap<>();
        List<String> headerRow = records.get(0);
        for (int i = 0; i < headerRow.size(); i++) {
            header.put(headerRow.get(i).trim().toLowerCase(Locale.ROOT), i);
        }
        for (String required : List.of("engine", "querytext", "cited")) {
            if (!header.containsKey(required)) {
                errors.add(new RowError(1, "필수 헤더가 없습니다: " + required
                        + " (헤더: engine,queryText,contentId,cited,citedUrl,checkedAt,note)"));
                return new Result(rows, errors);
            }
        }
        for (int r = 1; r < records.size(); r++) {
            int line = r + 1;
            List<String> cols = records.get(r);
            if (cols.stream().allMatch(c -> c == null || c.isBlank())) {
                continue;
            }
            try {
                rows.add(parseRow(line, cols, header));
            } catch (IllegalArgumentException e) {
                errors.add(new RowError(line, e.getMessage()));
            }
        }
        return new Result(rows, errors);
    }

    private static Row parseRow(int line, List<String> cols, Map<String, Integer> header) {
        String engine = cell(cols, header, "engine").toUpperCase(Locale.ROOT);
        if (!ENGINES.contains(engine)) {
            throw new IllegalArgumentException(
                    "engine 값이 올바르지 않습니다(CHATGPT/PERPLEXITY/GEMINI/CLAUDE/OTHER): " + engine);
        }
        String queryText = cell(cols, header, "querytext");
        if (queryText.isBlank()) {
            throw new IllegalArgumentException("queryText가 비어 있습니다.");
        }
        Long contentId = parseContentId(cell(cols, header, "contentid"));
        boolean cited = parseCited(cell(cols, header, "cited"));
        String citedUrl = blankToNull(cell(cols, header, "citedurl"));
        OffsetDateTime checkedAt = parseCheckedAt(cell(cols, header, "checkedat"));
        String note = blankToNull(cell(cols, header, "note"));
        return new Row(line, engine, queryText, contentId, cited, citedUrl, checkedAt, note);
    }

    static boolean parseCited(String raw) {
        String s = raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
        return switch (s) {
            case "true", "1", "y", "yes", "예", "인용", "o" -> true;
            case "false", "0", "n", "no", "아니오", "미인용", "x" -> false;
            default -> throw new IllegalArgumentException(
                    "cited 값이 올바르지 않습니다(true/false): " + raw);
        };
    }

    private static Long parseContentId(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        try {
            long value = Long.parseLong(raw.trim());
            if (value <= 0) {
                throw new NumberFormatException();
            }
            return value;
        } catch (NumberFormatException e) {
            throw new IllegalArgumentException("contentId가 양의 정수가 아닙니다: " + raw);
        }
    }

    /** ISO 일시 또는 yyyy-MM-dd(Asia/Seoul 자정). 비어 있으면 null(적재 시 NOW). */
    static OffsetDateTime parseCheckedAt(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String s = raw.trim();
        try {
            return OffsetDateTime.parse(s);
        } catch (DateTimeParseException ignored) {
            // 날짜만 있는 형식으로 재시도
        }
        try {
            return LocalDate.parse(s).atStartOfDay(SEOUL).toOffsetDateTime();
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException(
                    "checkedAt 형식이 올바르지 않습니다(ISO 일시 또는 yyyy-MM-dd): " + raw);
        }
    }

    private static String cell(List<String> cols, Map<String, Integer> header, String name) {
        Integer idx = header.get(name);
        if (idx == null || idx >= cols.size() || cols.get(idx) == null) {
            return "";
        }
        return cols.get(idx).trim();
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    /** 따옴표(이스케이프 "")와 셀 내 줄바꿈을 처리하는 레코드 분리. */
    static List<List<String>> splitRecords(String csv) {
        List<List<String>> records = new ArrayList<>();
        List<String> current = new ArrayList<>();
        StringBuilder cell = new StringBuilder();
        boolean inQuotes = false;
        for (int i = 0; i < csv.length(); i++) {
            char c = csv.charAt(i);
            if (inQuotes) {
                if (c == '"') {
                    if (i + 1 < csv.length() && csv.charAt(i + 1) == '"') {
                        cell.append('"');
                        i++;
                    } else {
                        inQuotes = false;
                    }
                } else {
                    cell.append(c);
                }
            } else if (c == '"') {
                inQuotes = true;
            } else if (c == ',') {
                current.add(cell.toString());
                cell.setLength(0);
            } else if (c == '\n' || c == '\r') {
                if (c == '\r' && i + 1 < csv.length() && csv.charAt(i + 1) == '\n') {
                    i++;
                }
                current.add(cell.toString());
                cell.setLength(0);
                records.add(current);
                current = new ArrayList<>();
            } else {
                cell.append(c);
            }
        }
        if (!cell.isEmpty() || !current.isEmpty()) {
            current.add(cell.toString());
            records.add(current);
        }
        return records;
    }
}
