package com.sunset.cms.common.util;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.function.BiConsumer;
import java.util.function.ObjLongConsumer;

/**
 * CommonUtil 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class CommonUtil {

    private CommonUtil() {}

    public static final int DEFAULT_MAX_MESSAGE_LEN = 500;
    public static final String DEFAULT_EMPTY_MESSAGE = "export failed";

    /**
     * 내보내기 파일명 접미사 등에 쓰는 UTC 타임스탬프({@code yyyyMMdd-HHmmss}).
     */
    public static final DateTimeFormatter EXPORT_FILE_TIMESTAMP_UTC =
            DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss").withZone(ZoneOffset.UTC);

    /**
     * Author 내보내기 API PAGE 모드에서 허용하는 pageSize 상한(각 Export 서비스와 동일).
     */
    public static final int EXPORT_PAGE_SIZE_MAX = 100;

    /**
     * 공백 제거 후 빈 값이면 null 반환.
     * (기본값/메시지 없이 단순 trim+empty 체크가 필요한 곳에서 사용)
     */
    public static String blankToNull(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    /**
     * 공백 제거(트림) 없이, 값이 비어있으면 null 반환.
     * (파일 경로/바이너리 프로퍼티처럼 원본 공백을 유지해야 하는 케이스에 대응)
     */
    public static String blankToNullNoTrim(String s) {
        if (s == null || s.isBlank()) {
            return null;
        }
        return s;
    }

    /**
     * Throwable 메시지를 trim 후 최대 길이만 보존.
     * 메시지가 null이면 예외 클래스 simple name 반환.
     */
    public static String safeMessage(Throwable e) {
        return safeMessage(e, DEFAULT_MAX_MESSAGE_LEN);
    }

    /**
     * Throwable 메시지를 trim 후 최대 길이만 보존.
     * 메시지가 null이면 예외 클래스 simple name 반환.
     */
    public static String safeMessage(Throwable e, int maxLen) {
        if (e == null) {
            return "null";
        }
        String m = e.getMessage();
        if (m == null) {
            return e.getClass().getSimpleName();
        }
        String t = m.trim();
        if (t.length() > maxLen) {
            return t.substring(0, maxLen);
        }
        return t;
    }

    /**
     * 문자열을 최대 길이까지만 보존하고, null/빈 값이면 defaultValue 반환.
     */
    public static String truncateOrDefault(String message, int maxLen, String defaultValue) {
        if (message == null || message.isEmpty()) {
            return defaultValue;
        }
        if (message.length() <= maxLen) {
            return message;
        }
        return message.substring(0, maxLen);
    }

    /**
     * EXPORT의 PAGE 모드에서 page/pageSize가 비어 있으면 INVALID_INPUT 예외를 던진다.
     */
    public static void validatePageMode(boolean pageMode, Integer page, Integer pageSize) {
        if (!pageMode) {
            return;
        }
        if (page == null || pageSize == null) {
            throw new BusinessException(ErrorCode.INVALID_INPUT);
        }
    }

    /**
     * 엑셀/CSV 등에 넣을 표시 문자열로 정규화한다.
     * <ul>
     *   <li>{@code null} → 빈 문자열</li>
     *   <li>{@link CharSequence}(문자열 포함) → {@link String#trim()} 후 {@link String#isBlank()} 이면 빈 문자열, 아니면 trim된 문자열</li>
     *   <li>그 외(숫자·불리언·{@link Long} 등) → {@link String#valueOf(Object)}</li>
     * </ul>
     */
    public static String nullToEmpty(Object o) {
        if (o == null) {
            return "";
        }
        if (o instanceof CharSequence cs) {
            String t = cs.toString().trim();
            return t.isBlank() ? "" : t;
        }
        return String.valueOf(o);
    }

    /**
     * CSV 한 필드 이스케이프(RFC 4180 스타일). null은 빈 셀로 취급.
     */
    public static String csvEscape(String s) {
        if (s == null) {
            return "";
        }
        // 스프레드시트 수식 인젝션 방지: =, +, -, @, 탭/CR로 시작하는 셀은 작은따옴표로 무력화한다.
        String guarded = s;
        String stripped = guarded.stripLeading();
        boolean numeric = stripped.matches("[+-]?\\d+(\\.\\d+)?");
        if (!numeric && !stripped.isEmpty() && "=+-@\t\r".indexOf(stripped.charAt(0)) >= 0) {
            guarded = "'" + guarded;
        }
        String t = guarded.replace("\"", "\"\"");
        if (t.contains(",") || t.contains("\n") || t.contains("\r") || t.contains("\"")) {
            return "\"" + t + "\"";
        }
        return t;
    }

    /**
     * 각 요소에 {@link #csvEscape(String)}를 적용한 새 배열(헤더·행 동일 규칙).
     */
    public static String[] csvEscapeCells(String[] cells) {
        String[] out = new String[cells.length];
        for (int i = 0; i < cells.length; i++) {
            out[i] = csvEscape(cells[i]);
        }
        return out;
    }

    /**
     * UTF-16 코드 유닛 기준으로 길이를 제한한다. null이면 빈 문자열.
     * (스냅샷·메모 텍스트 셀 등)
     */
    public static String truncateUtf16ToEmpty(String s, int maxLen) {
        if (s == null) {
            return "";
        }
        if (s.length() <= maxLen) {
            return s;
        }
        return s.substring(0, maxLen);
    }

    /**
     * UTF-16 코드 유닛 기준으로 길이를 제한한다. null이면 null 유지.
     * (IP·UA 등 선택 필드)
     */
    public static String truncateUtf16Nullable(String s, int maxLen) {
        if (s == null) {
            return null;
        }
        if (s.length() <= maxLen) {
            return s;
        }
        return s.substring(0, maxLen);
    }

    /**
     * 목록 조회에서 page가 음수이면 0으로 보정.
     */
    /** 페이지 상한. 오프셋 오버플로·과대 스캔을 막는다(0부터 시작). */
    public static final int MAX_PAGE = 10_000;

    public static int normalizePage(int page) {
        return Math.min(MAX_PAGE, Math.max(0, page));
    }

    /**
     * 목록 조회에서 size가 유효하지 않으면 defaultSize로 보정하고, maxSize를 초과하면 maxSize로 제한.
     */
    public static int normalizePageSize(int size, int maxSize, int defaultSize) {
        if (size <= 0) {
            return defaultSize;
        }
        return Math.min(size, maxSize);
    }

    /**
     * 공백/null이면 null, 허용 값이면 대문자 정규화, 그 외는 INVALID_INPUT.
     * (예: scope=WORK/ACCESS, accessType=LOGIN/LOGOUT/FORCED_LOGIN 등)
     */
    public static String parseAllowedUpperOrNull(String raw, Set<String> allowedUpper) {
        String s = blankToNull(raw);
        if (s == null) {
            return null;
        }
        String u = s.toUpperCase(Locale.ROOT);
        if (allowedUpper != null && allowedUpper.contains(u)) {
            return u;
        }
        throw new BusinessException(ErrorCode.INVALID_INPUT);
    }

    /**
     * 목록 표시 번호(listNo)를 total 기준 내림차순(최신이 1이 아니라 total부터 감소)으로 채운다.
     * <p>예: total=100, offset=0이면 첫 행 listNo=100, 다음 99...</p>
     */
    public static <T> void applyDescendingListNo(
            List<T> items, long total, int offset, ObjLongConsumer<T> setter) {
        if (items == null || items.isEmpty() || total <= 0 || setter == null) {
            return;
        }
        long start = Math.max(0L, total - offset);
        for (int i = 0; i < items.size(); i++) {
            T row = items.get(i);
            if (row == null) {
                continue;
            }
            setter.accept(row, Math.max(1L, start - i));
        }
    }

    /**
     * {@link #applyDescendingListNo(List, long, int, ObjLongConsumer)}의 boxed setter 버전.
     * <p>모델이 {@code setListNo(Long)}처럼 래퍼 타입을 받는 경우, 호출부에서 메소드 레퍼런스를 유지하기 위해 제공한다.</p>
     */
    @SuppressWarnings({"java:S4276", "java:S1612"})
    public static <T> void applyDescendingListNoBoxed(
            List<T> items, long total, int offset, BiConsumer<T, Long> setter) {
        if (setter == null) {
            return;
        }
        applyDescendingListNo(items, total, offset, (row, n) -> setter.accept(row, n));
    }

    /**
     * 불변 레코드 목록에 내림차순 표시 번호(listNo)를 채운 새 목록을 반환한다.
     * 각 행의 {@code withListNo} 복사 메서드를 넘긴다.
     */
    public static <T> List<T> withDescendingListNo(
            List<T> items, long total, int offset, java.util.function.BiFunction<T, Long, T> withListNo) {
        if (items == null || items.isEmpty()) {
            return items == null ? List.of() : items;
        }
        long start = Math.max(0L, total - offset);
        List<T> result = new java.util.ArrayList<>(items.size());
        for (int i = 0; i < items.size(); i++) {
            T row = items.get(i);
            result.add(row == null ? null : withListNo.apply(row, Math.max(1L, start - i)));
        }
        return result;
    }
}

