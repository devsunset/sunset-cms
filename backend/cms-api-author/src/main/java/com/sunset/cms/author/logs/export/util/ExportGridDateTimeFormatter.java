package com.sunset.cms.author.logs.export.util;

import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;

/**
 * ExportGridDateTimeFormatter 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class ExportGridDateTimeFormatter {

    /** CMS 관리 화면 기본 타임존(시드·사용자 기본값과 동일). */
    private static final ZoneId GRID_ZONE = ZoneId.of("Asia/Seoul");

    private static final DateTimeFormatter GRID_PATTERN = DateTimeFormatter.ofPattern("uuuu-MM-dd HH:mm:ss");

    /** {@code formatDateTimeDisplay} 기본 empty 문자(Em dash). */
    private static final String EMPTY_DISPLAY = "\u2014";

    private ExportGridDateTimeFormatter() {}

    /**
     * 그리드와 동일: 값 없으면 {@code —}, 있으면 {@code uuuu-MM-dd HH:mm:ss} (서울 기준).
     */
    public static String formatOrDash(OffsetDateTime t) {
        if (t == null) {
            return EMPTY_DISPLAY;
        }
        return t.atZoneSameInstant(GRID_ZONE).format(GRID_PATTERN);
    }
}
