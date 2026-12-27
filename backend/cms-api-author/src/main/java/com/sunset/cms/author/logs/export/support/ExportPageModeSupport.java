package com.sunset.cms.author.logs.export.support;

import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import com.sunset.cms.common.util.CommonUtil;

/**
 * ExportPageModeSupport 클래스.
 *
 * 백엔드 모듈에서 핵심 책임을 수행하는 구성 요소이다.
 * 도메인 규칙과 기술 정책 사이의 경계를 명확히 유지하도록 설계되었다.
 */
public final class ExportPageModeSupport {

    private ExportPageModeSupport() {}

    /** 전체 일치 건수가 상한을 넘으면 {@link ErrorCode#EXPORT_ROW_LIMIT_EXCEEDED}. */
    public static void requireWithinMaxRows(long totalMatching, int maxRows) {
        if (totalMatching > maxRows) {
            throw new BusinessException(ErrorCode.EXPORT_ROW_LIMIT_EXCEEDED);
        }
    }

    /** FILTERED_ALL에서 사용: 0건이면 0, 아니면 전체 건수만큼 limit. */
    public static int limitForFilteredAll(long totalMatching) {
        return totalMatching > 0 ? Math.toIntExact(totalMatching) : 0;
    }

    /** PAGE 모드: page·size 보정(기본 0·20, size 상한). */
    public static NormalizedPageSize normalizePageAndSize(Integer page, Integer pageSize) {
        int p = page != null ? Math.max(0, page) : 0;
        int s = pageSize != null ? pageSize : 20;
        if (s <= 0 || s > CommonUtil.EXPORT_PAGE_SIZE_MAX) {
            s = 20;
        }
        return new NormalizedPageSize(p, s);
    }

    public record NormalizedPageSize(int page, int size) {
        public int offset() {
            return page * size;
        }
    }
}
