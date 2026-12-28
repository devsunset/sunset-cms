package com.sunset.cms.author.assets.service.support;

import com.sunset.cms.author.assets.dto.params.AssetListParams;
import com.sunset.cms.author.assets.dto.params.AssetListQueryMode;
import com.sunset.cms.author.assets.dto.request.AssetListFilterRequest;
import com.sunset.cms.common.exception.BusinessException;
import com.sunset.cms.common.exception.ErrorCode;
import java.time.DateTimeException;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;

/**
 * AssetListParamsFactory 클래스.
 *
 * 도메인 규칙을 조합하고 트랜잭션 경계를 관리하는 비즈니스 서비스이다.
 * Mapper/외부 연동을 묶어 유스케이스 단위로 처리 결과와 실패 조건을 통제한다.
 */
public final class AssetListParamsFactory {

    private static final String SORT_UPLOADED_DATE = "UPLOADED_DATE";
    private static final String ASSET_APPROVAL_APPROVED = "APPROVED";
    private static final String ASSET_APPROVAL_REJECTED = "REJECTED";
    private static final String ASSET_APPROVAL_SUBMITTED = "SUBMITTED";
    private static final String APPROVAL_PENDING = "PENDING";
    private static final String ASSET_OTHER = "OTHER";

    private AssetListParamsFactory() {}

    public static AssetListParams build(
            AssetTenantContext tenant, AssetListFilterRequest filter, AssetListQueryMode mode) {
        String sortBy = filter.sortBy();
        String sortDir = filter.sortDir();
        String uploadedDateFrom = filter.uploadedDateFrom();
        String uploadedDateTo = filter.uploadedDateTo();
        if (mode == AssetListQueryMode.FACET) {
            sortBy = SORT_UPLOADED_DATE;
            sortDir = "DESC";
        }
        if (mode == AssetListQueryMode.TRASH_LIST || mode == AssetListQueryMode.EXPORT) {
            uploadedDateFrom = null;
            uploadedDateTo = null;
        }

        String normalizedSortBy = normalizeSortBy(sortBy);
        String normalizedSortDir = normalizeSortDir(sortDir);
        String normalizedFileType = normalizeFileTypeOrNull(filter.fileType());
        String normalizedApproval = normalizeApprovalStatusFilterOrNull(filter.approvalStatus());
        UploadedDateRange uploadedRange =
                resolveUploadedDateRange(
                        uploadedDateFrom, uploadedDateTo, filter.year(), filter.month(), filter.day());
        OffsetDateTime createdFromTs = parseDateStartUtcOrNull(filter.createdAtFrom());
        OffsetDateTime createdToTs = parseDateEndExclusiveUtcOrNull(filter.createdAtTo());
        OffsetDateTime modifiedFromTs = parseDateStartUtcOrNull(filter.modifiedAtFrom());
        OffsetDateTime modifiedToTs = parseDateEndExclusiveUtcOrNull(filter.modifiedAtTo());
        return new AssetListParams(
                tenant.groupCodeFilter(),
                filter.deptCode(),
                null,
                null,
                null,
                filter.q(),
                filter.mimeType(),
                normalizedFileType,
                normalizedApproval,
                filter.uploadedBy(),
                uploadedRange.from(),
                uploadedRange.toExclusive(),
                createdFromTs,
                createdToTs,
                modifiedFromTs,
                modifiedToTs,
                normalizedSortBy,
                normalizedSortDir,
                filter.categoryId());
    }

    private static String normalizeSortBy(String raw) {
        if (raw == null || raw.isBlank()) {
            return SORT_UPLOADED_DATE;
        }
        String u = raw.trim().toUpperCase();
        if (!SORT_UPLOADED_DATE.equals(u)
                && !"CREATED_AT".equals(u)
                && !"MODIFIED_AT".equals(u)
                && !"NAME".equals(u)
                && !"FILE_SIZE".equals(u)) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "sortBy는 UPLOADED_DATE, CREATED_AT, MODIFIED_AT, NAME, FILE_SIZE 중 하나여야 합니다.");
        }
        return u;
    }

    private static String normalizeSortDir(String raw) {
        if (raw == null || raw.isBlank()) {
            return "DESC";
        }
        String u = raw.trim().toUpperCase();
        if (!"ASC".equals(u) && !"DESC".equals(u)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "sortDir는 ASC 또는 DESC 이어야 합니다.");
        }
        return u;
    }

    private static String normalizeFileTypeOrNull(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String u = raw.trim().toUpperCase();
        if (!"IMAGES".equals(u) && !"DOCUMENTS".equals(u) && !"VIDEOS".equals(u) && !ASSET_OTHER.equals(u)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "fileType은 IMAGES, DOCUMENTS, VIDEOS, OTHER 중 하나여야 합니다.");
        }
        return u;
    }

    private static String normalizeApprovalStatusFilterOrNull(String raw) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String u = raw.trim().toUpperCase();
        if ("NO_STATUS".equals(u)) {
            return APPROVAL_PENDING;
        }
        if (!ASSET_APPROVAL_APPROVED.equals(u)
                && !ASSET_APPROVAL_REJECTED.equals(u)
                && !APPROVAL_PENDING.equals(u)
                && !ASSET_APPROVAL_SUBMITTED.equals(u)) {
            throw new BusinessException(
                    ErrorCode.INVALID_INPUT,
                    "approvalStatus는 APPROVED, REJECTED, SUBMITTED, NO_STATUS 중 하나여야 합니다.");
        }
        return u;
    }

    private static OffsetDateTime parseDateStartUtcOrNull(String raw) {
        String s = raw == null ? null : raw.trim();
        if (s == null || s.isEmpty()) {
            return null;
        }
        try {
            LocalDate d = LocalDate.parse(s);
            return d.atTime(LocalTime.MIDNIGHT).atOffset(ZoneOffset.UTC);
        } catch (DateTimeParseException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "날짜는 YYYY-MM-DD 형식이어야 합니다.");
        }
    }

    private static OffsetDateTime parseDateEndExclusiveUtcOrNull(String raw) {
        String s = raw == null ? null : raw.trim();
        if (s == null || s.isEmpty()) {
            return null;
        }
        try {
            LocalDate d = LocalDate.parse(s);
            return d.plusDays(1).atTime(LocalTime.MIDNIGHT).atOffset(ZoneOffset.UTC);
        } catch (DateTimeParseException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "날짜는 YYYY-MM-DD 형식이어야 합니다.");
        }
    }

    private static LocalDate parseLocalDateOrNull(String raw) {
        String s = raw == null ? null : raw.trim();
        if (s == null || s.isEmpty()) {
            return null;
        }
        try {
            return LocalDate.parse(s);
        } catch (DateTimeParseException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "날짜는 YYYY-MM-DD 형식이어야 합니다.");
        }
    }

    private static LocalDate parseLocalDateEndExclusiveOrNull(String raw) {
        LocalDate d = parseLocalDateOrNull(raw);
        return d != null ? d.plusDays(1) : null;
    }

    private static UploadedDateRange resolveUploadedDateRange(
            String uploadedDateFrom,
            String uploadedDateTo,
            String year,
            String month,
            String day) {
        LocalDate explicitFrom = parseLocalDateOrNull(uploadedDateFrom);
        LocalDate explicitToExclusive = parseLocalDateEndExclusiveOrNull(uploadedDateTo);
        if (explicitFrom != null || explicitToExclusive != null) {
            validateUploadedDateRange(explicitFrom, explicitToExclusive);
            return new UploadedDateRange(explicitFrom, explicitToExclusive);
        }
        return uploadedDateRangeFromYearMonthDay(year, month, day);
    }

    private static UploadedDateRange uploadedDateRangeFromYearMonthDay(String year, String month, String day) {
        String y = year == null ? null : year.trim();
        String m = month == null ? null : month.trim();
        String d = day == null ? null : day.trim();
        if (isAllEmptyYearMonthDayParts(y, m, d)) {
            return new UploadedDateRange(null, null);
        }
        if (y == null || y.isEmpty()) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "month/day 필터는 year와 함께 지정해야 합니다.");
        }
        return parseUploadedDateRangeFromYmdParts(y, m, d);
    }

    private static boolean isAllEmptyYearMonthDayParts(String y, String m, String d) {
        return (y == null || y.isEmpty()) && (m == null || m.isEmpty()) && (d == null || d.isEmpty());
    }

    private static UploadedDateRange parseUploadedDateRangeFromYmdParts(String y, String m, String d) {
        try {
            int yi = Integer.parseInt(y);
            if (m == null || m.isEmpty()) {
                return uploadedDateRangeForYearOnly(yi);
            }
            int mi = Integer.parseInt(m);
            if (d == null || d.isEmpty()) {
                return uploadedDateRangeForYearMonth(yi, mi);
            }
            int di = Integer.parseInt(d);
            return uploadedDateRangeForFullDate(yi, mi, di);
        } catch (DateTimeException | NumberFormatException e) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "year/month/day 날짜 필터 값이 올바르지 않습니다.");
        }
    }

    private static UploadedDateRange uploadedDateRangeForYearOnly(int yi) {
        LocalDate from = LocalDate.of(yi, 1, 1);
        return new UploadedDateRange(from, from.plusYears(1));
    }

    private static UploadedDateRange uploadedDateRangeForYearMonth(int yi, int mi) {
        LocalDate from = LocalDate.of(yi, mi, 1);
        return new UploadedDateRange(from, from.plusMonths(1));
    }

    private static UploadedDateRange uploadedDateRangeForFullDate(int yi, int mi, int di) {
        LocalDate from = LocalDate.of(yi, mi, di);
        return new UploadedDateRange(from, from.plusDays(1));
    }

    private static void validateUploadedDateRange(LocalDate from, LocalDate toExclusive) {
        if (from != null && toExclusive != null && !from.isBefore(toExclusive)) {
            throw new BusinessException(ErrorCode.INVALID_INPUT, "uploadedDateFrom은 uploadedDateTo보다 이전이어야 합니다.");
        }
    }

    private record UploadedDateRange(LocalDate from, LocalDate toExclusive) {}
}
